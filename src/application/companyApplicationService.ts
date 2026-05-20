import {
  ICompanyRepository,
  IExtensionConfiguration,
  ICompanyLogoLoader,
  IUserPrompt,
  CompanyConfig,
} from "../core/ports";
import { DataChangeNotifier } from "./dataChangeNotifier";

export class CompanyApplicationService {
  constructor(
    private readonly configuration: IExtensionConfiguration,
    private readonly company: ICompanyRepository,
    private readonly logoLoader: ICompanyLogoLoader,
    private readonly prompt: IUserPrompt,
    private readonly changes: DataChangeNotifier
  ) {}

  async editCompanySettings(): Promise<void> {
    const current = this.configuration.get().company;
    const updated = await this.collectCompanyInput(current);
    if (!updated) {
      return;
    }

    await this.configuration.updateCompany(updated);
    this.syncCompanyToDatabase(updated);
    this.changes.notify();
    await this.prompt.showInformationMessage("Company settings saved.");
  }

  async setCompanyLogo(): Promise<void> {
    const uris = await this.prompt.showOpenDialog({
      title: "Select company logo for invoices",
      canSelectMany: false,
      filters: { Images: ["png", "jpg", "jpeg"] },
    });

    if (!uris?.length) {
      return;
    }

    const path = uris[0].fsPath;
    await this.configuration.updateLogoPath(path);

    if (this.logoLoader.load(path)) {
      await this.prompt.showInformationMessage("Company logo saved for invoices.");
    } else {
      await this.prompt.showWarningMessage(
        "Logo path saved, but the file could not be read. Use PNG or JPEG."
      );
    }
  }

  syncCompanyToDatabase(company?: CompanyConfig): void {
    const c = company ?? this.configuration.get().company;
    this.company.syncFromConfig(
      c.name,
      c.addressLine1,
      c.addressLine2,
      c.email,
      c.paymentInstructions
    );
  }

  private async collectCompanyInput(
    existing: CompanyConfig
  ): Promise<CompanyConfig | undefined> {
    const name = await this.prompt.showInputBox({
      prompt: "Company name (on invoice header)",
      value: existing.name,
    });
    if (!name?.trim()) {
      return undefined;
    }

    const addressLine1 = await this.prompt.showInputBox({
      prompt: "Address line 1",
      value: existing.addressLine1,
    });
    if (addressLine1 === undefined) {
      return undefined;
    }

    const addressLine2 = await this.prompt.showInputBox({
      prompt: "Address line 2 (city, state, zip)",
      value: existing.addressLine2,
    });
    if (addressLine2 === undefined) {
      return undefined;
    }

    const email = await this.prompt.showInputBox({
      prompt: "Company email",
      value: existing.email,
    });
    if (email === undefined) {
      return undefined;
    }

    const paymentInstructions = await this.prompt.showInputBox({
      prompt: "Payment instructions (invoice footer)",
      value: existing.paymentInstructions,
    });
    if (paymentInstructions === undefined) {
      return undefined;
    }

    return {
      name: name.trim(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim(),
      email: email.trim(),
      paymentInstructions: paymentInstructions.trim(),
      logoPath: existing.logoPath,
    };
  }
}
