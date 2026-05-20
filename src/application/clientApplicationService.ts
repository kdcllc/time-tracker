import { IClientRepository, ClientInput, IUserPrompt } from "../core/ports";
import { Client } from "../types";
import { slugify } from "../utils/dates";
import { DataChangeNotifier } from "./dataChangeNotifier";

export class ClientApplicationService {
  constructor(
    private readonly clients: IClientRepository,
    private readonly prompt: IUserPrompt,
    private readonly changes: DataChangeNotifier
  ) {}

  async addClient(): Promise<void> {
    const input = await this.collectClientInput();
    if (!input) {
      return;
    }
    if (this.clients.getBySlug(input.slug)) {
      this.prompt.showErrorMessage(`Client slug "${input.slug}" already exists.`);
      return;
    }
    this.clients.create(input);
    this.changes.notify();
    await this.prompt.showInformationMessage(`Client "${input.name}" added.`);
  }

  async editClient(clientId?: number): Promise<void> {
    const client = await this.resolveClient(clientId);
    if (!client) {
      return;
    }
    const input = await this.collectClientInput(client);
    if (!input) {
      return;
    }
    this.clients.update(client.id, input);
    this.changes.notify();
    await this.prompt.showInformationMessage(`Client "${input.name}" updated.`);
  }

  private async resolveClient(clientId?: number): Promise<Client | undefined> {
    if (clientId) {
      return this.clients.getById(clientId);
    }
    const picked = await this.prompt.showQuickPick(
      this.clients.listActive().map((c) => ({ label: c.name, client: c })),
      { placeHolder: "Select client to edit" }
    );
    return picked?.client;
  }

  private async collectClientInput(existing?: Client): Promise<ClientInput | undefined> {
    const name = await this.prompt.showInputBox({
      prompt: "Company name",
      value: existing?.name,
    });
    if (!name?.trim()) {
      return undefined;
    }

    const slug = await this.prompt.showInputBox({
      prompt: "Slug (used in invoice numbers, e.g. northwind)",
      value: existing?.slug ?? slugify(name.trim()),
    });
    if (!slug?.trim()) {
      return undefined;
    }

    const customerId = await this.prompt.showInputBox({
      prompt: "Customer ID",
      value: existing?.customerId,
    });
    const email = await this.prompt.showInputBox({
      prompt: "Email (payables)",
      value: existing?.email,
    });
    const addressLine1 = await this.prompt.showInputBox({
      prompt: "Address line 1",
      value: existing?.addressLine1,
    });
    const addressLine2 = await this.prompt.showInputBox({
      prompt: "Address line 2",
      value: existing?.addressLine2,
    });
    const cityStateZip = await this.prompt.showInputBox({
      prompt: "City, State ZIP",
      value: existing?.cityStateZip,
    });
    const phone = await this.prompt.showInputBox({
      prompt: "Phone",
      value: existing?.phone,
    });
    const rateStr = await this.prompt.showInputBox({
      prompt: "Default hourly rate (USD)",
      value: existing ? String(existing.defaultRateCents / 100) : "125",
    });
    const rate = parseFloat(rateStr ?? "125");
    const defaultRateCents = Math.round((isNaN(rate) ? 125 : rate) * 100);

    return {
      slug: slug.trim(),
      name: name.trim(),
      customerId: customerId ?? "",
      email: email ?? "",
      addressLine1: addressLine1 ?? "",
      addressLine2: addressLine2 ?? "",
      cityStateZip: cityStateZip ?? "",
      phone: phone ?? "",
      defaultRateCents,
    };
  }
}
