import * as path from "path";
import {
  IClientRepository,
  ICompanyRepository,
  ICompanyLogoLoader,
  IExtensionConfiguration,
  IInvoiceFileStorage,
  IInvoicePdfGenerator,
  IInvoicePreview,
  IInvoiceRepository,
  ITimeEntryRepository,
  IUserPrompt,
} from "../core/ports";
import { Client, InvoicePreviewLine } from "../types";
import { computeInvoiceTotals } from "../pdf/invoicePdf";
import { toIsoDate } from "../utils/dates";
import { InvoiceDraftService } from "./invoiceDraftService";
import { pickInvoicePeriod } from "./invoicePeriodPicker";
import { DataChangeNotifier } from "./dataChangeNotifier";

export class InvoiceApplicationService {
  private readonly draftService: InvoiceDraftService;

  constructor(
    private readonly configuration: IExtensionConfiguration,
    private readonly company: ICompanyRepository,
    private readonly clients: IClientRepository,
    private readonly entries: ITimeEntryRepository,
    private readonly invoices: IInvoiceRepository,
    private readonly pdfGenerator: IInvoicePdfGenerator,
    private readonly fileStorage: IInvoiceFileStorage,
    private readonly preview: IInvoicePreview,
    private readonly logoLoader: ICompanyLogoLoader,
    private readonly prompt: IUserPrompt,
    private readonly changes: DataChangeNotifier
  ) {
    this.draftService = new InvoiceDraftService(this.invoices);
  }

  async generateInvoice(defaultClientId?: number): Promise<void> {
    const period = await pickInvoicePeriod(
      this.prompt,
      this.configuration,
      this.draftService
    );
    if (!period) {
      return;
    }

    const clients = this.clients.listActive();
    if (clients.length === 0) {
      await this.prompt.showWarningMessage("Add a client before generating an invoice.");
      return;
    }

    const client = await this.pickClient(clients, defaultClientId);
    if (!client) {
      return;
    }

    const unbilled = this.entries.listUnbilledForClient(
      client.id,
      period.start,
      period.end
    );
    if (unbilled.length === 0) {
      await this.prompt.showWarningMessage(
        `No unbilled entries for ${client.name} between ${period.start} and ${period.end}.`
      );
      return;
    }

    const rateCents = await this.pickRateCents(client);
    if (!rateCents) {
      return;
    }

    const previewLines = this.draftService.buildPreviewLines(unbilled, rateCents);
    const confirmed = await this.preview.show(
      client,
      period.start,
      period.end,
      rateCents,
      previewLines
    );
    if (!confirmed) {
      return;
    }

    await this.finalizeInvoice(client, period.start, period.end, rateCents, confirmed.lines);
  }

  async openInvoice(invoiceId: number): Promise<void> {
    const invoice = this.invoices.getById(invoiceId);
    if (!invoice) {
      return;
    }
    const pdfPath = path.join(
      this.fileStorage.getInvoicesDirectory(),
      invoice.pdfRelativePath
    );
    if (!this.fileStorage.exists(pdfPath)) {
      this.prompt.showErrorMessage("Invoice PDF not found.");
      return;
    }
    await this.fileStorage.openExternal(pdfPath);
  }

  revealInvoicesFolder(): void {
    this.fileStorage.revealInvoicesFolder();
  }

  private async finalizeInvoice(
    client: Client,
    periodStart: string,
    periodEnd: string,
    rateCents: number,
    lines: InvoicePreviewLine[]
  ): Promise<void> {
    const { totalHours, totalCents } = computeInvoiceTotals(lines);
    if (totalHours === 0) {
      await this.prompt.showWarningMessage("No lines selected for invoice.");
      return;
    }

    const invoiceDate = new Date();
    const invoiceNumber = this.draftService.allocateInvoiceNumber(
      client.slug,
      invoiceDate
    );

    const settings = this.configuration.get();
    this.company.syncFromConfig(
      settings.company.name,
      settings.company.addressLine1,
      settings.company.addressLine2,
      settings.company.email,
      settings.company.paymentInstructions
    );
    const company = this.company.get();

    const logo = this.logoLoader.loadConfigured();
    if (settings.company.logoPath && !logo) {
      const resolved = this.logoLoader.resolvePath(settings.company.logoPath);
      await this.prompt.showWarningMessage(
        resolved
          ? `Company logo not found or unsupported format: ${resolved}`
          : "Company logo path is invalid."
      );
    }

    const pdfBytes = await this.pdfGenerator.generate({
      company,
      client,
      invoiceNumber,
      invoiceDate,
      periodStart,
      periodEnd,
      rateCents,
      lines,
      logo,
    });

    const pdfFileName = `${invoiceNumber}.pdf`;
    const saved = this.fileStorage.save(client.slug, pdfFileName, pdfBytes);

    const invoice = this.invoices.create(
      {
        clientId: client.id,
        invoiceNumber,
        invoiceDate: toIsoDate(invoiceDate),
        periodStart,
        periodEnd,
        rateCents,
        totalHours,
        totalCents,
        pdfRelativePath: saved.relativePath,
        createdAt: new Date().toISOString(),
      },
      lines
        .filter((l) => l.included)
        .map((l) => ({
          timeEntryId: l.timeEntryId,
          workDate: l.workDate,
          description: l.description,
          hoursDecimal: l.hoursDecimal,
          lineTotalCents: l.lineTotalCents,
        }))
    );

    this.entries.markBilled(
      lines.filter((l) => l.included).map((l) => l.timeEntryId)
    );

    this.fileStorage.copyToExport(
      saved.absolutePath,
      pdfFileName,
      invoiceDate.getFullYear()
    );

    await this.fileStorage.openExternal(saved.absolutePath);
    this.changes.notify();
    await this.prompt.showInformationMessage(
      `Invoice ${invoice.invoiceNumber} created — $${(totalCents / 100).toFixed(2)}`
    );
  }

  private async pickClient(
    clients: Client[],
    defaultClientId?: number
  ): Promise<Client | undefined> {
    if (defaultClientId) {
      return this.clients.getById(defaultClientId);
    }
    const picked = await this.prompt.showQuickPick(
      clients.map((c) => ({
        label: c.name,
        description: `${c.slug} — $${(c.defaultRateCents / 100).toFixed(2)}/hr`,
        client: c,
      })),
      { placeHolder: "Select client for invoice" }
    );
    return picked?.client;
  }

  private async pickRateCents(client: Client): Promise<number | undefined> {
    const rateStr = await this.prompt.showInputBox({
      prompt: "Hourly rate for this invoice (USD)",
      value: String(client.defaultRateCents / 100),
    });
    if (!rateStr) {
      return undefined;
    }
    const rate = parseFloat(rateStr);
    if (isNaN(rate) || rate <= 0) {
      this.prompt.showErrorMessage("Invalid rate.");
      return undefined;
    }
    return Math.round(rate * 100);
  }
}
