import {
  IClientRepository,
  IProjectRepository,
  ITimeEntryRepository,
  IUserPrompt,
} from "../core/ports";
import { TimeEntry } from "../types";
import { parseDateInput, toIsoDate } from "../utils/dates";
import { DataChangeNotifier } from "./dataChangeNotifier";

export class TimeEntryApplicationService {
  constructor(
    private readonly clients: IClientRepository,
    private readonly projects: IProjectRepository,
    private readonly entries: ITimeEntryRepository,
    private readonly prompt: IUserPrompt,
    private readonly changes: DataChangeNotifier
  ) {}

  async addManualEntry(defaultClientId?: number): Promise<void> {
    const clientId = await this.resolveClientId(defaultClientId);
    if (!clientId) {
      return;
    }

    const client = this.clients.getById(clientId)!;
    const projectId = await this.pickProject(clientId);
    if (projectId === undefined) {
      return;
    }

    const workDate = await this.pickWorkDate();
    if (!workDate) {
      return;
    }

    const projects = this.projects.listByClient(clientId);
    const description = await this.prompt.showInputBox({
      prompt: "Description",
      value: projects.find((p) => p.id === projectId)?.name ?? client.name,
    });
    if (!description?.trim()) {
      return;
    }

    const hours = await this.pickHours();
    if (!hours) {
      return;
    }

    const rateCents = await this.pickRateCents(client.defaultRateCents);
    if (!rateCents) {
      return;
    }

    this.entries.create({
      clientId,
      projectId,
      workDate,
      description: description.trim(),
      hoursDecimal: hours,
      rateCents,
      source: "manual",
    });
    this.changes.notify();

    await this.prompt.showInformationMessage(
      `Entry saved: ${hours.toFixed(2)}h — ${description.trim()}`
    );
  }

  async editEntry(entryId?: number): Promise<void> {
    const entry = await this.resolveEntry(entryId);
    if (!entry) {
      return;
    }
    if (entry.billed) {
      await this.prompt.showWarningMessage("Cannot edit a billed entry.");
      return;
    }

    const dateStr = await this.prompt.showInputBox({
      prompt: "Work date (M/D/YYYY or YYYY-MM-DD)",
      value: entry.workDate,
    });
    if (!dateStr) {
      return;
    }
    const parsed =
      parseDateInput(dateStr) ?? parseDateInput(entry.workDate.replace(/-/g, "/"));
    const workDate = parsed ? toIsoDate(parsed) : entry.workDate;

    const description = await this.prompt.showInputBox({
      prompt: "Description",
      value: entry.description,
    });
    if (!description?.trim()) {
      return;
    }

    const hoursStr = await this.prompt.showInputBox({
      prompt: "Hours",
      value: String(entry.hoursDecimal),
    });
    if (!hoursStr) {
      return;
    }
    const hours = parseFloat(hoursStr);
    if (isNaN(hours) || hours <= 0) {
      this.prompt.showErrorMessage("Invalid hours.");
      return;
    }

    const rateStr = await this.prompt.showInputBox({
      prompt: "Hourly rate (USD)",
      value: String(entry.rateCents / 100),
    });
    if (!rateStr) {
      return;
    }
    const rateCents = Math.round(parseFloat(rateStr) * 100);

    this.entries.update(entry.id, workDate, description.trim(), hours, rateCents);
    this.changes.notify();
    await this.prompt.showInformationMessage("Entry updated.");
  }

  async deleteEntry(entryId?: number): Promise<void> {
    const id = await this.resolveEntryId(entryId);
    if (!id) {
      return;
    }

    const confirm = await this.prompt.showWarningMessage(
      "Delete this time entry?",
      "Delete"
    );
    if (confirm === "Delete") {
      this.entries.delete(id);
      this.changes.notify();
      await this.prompt.showInformationMessage("Entry deleted.");
    }
  }

  private async resolveClientId(defaultClientId?: number): Promise<number | undefined> {
    if (defaultClientId) {
      return defaultClientId;
    }
    const picked = await this.prompt.showQuickPick(
      this.clients.listActive().map((c) => ({ label: c.name, id: c.id })),
      { placeHolder: "Select client" }
    );
    return picked?.id;
  }

  private async pickProject(clientId: number): Promise<number | null | undefined> {
    const projects = this.projects.listByClient(clientId);
    if (projects.length === 0) {
      return null;
    }
    const projectPick = await this.prompt.showQuickPick(
      [
        { label: "(none)", id: null },
        ...projects.map((p) => ({ label: p.name, id: p.id as number | null })),
      ],
      { placeHolder: "Select project (optional)" }
    );
    if (projectPick === undefined) {
      return undefined;
    }
    return projectPick.id;
  }

  private async pickWorkDate(): Promise<string | undefined> {
    const dateStr = await this.prompt.showInputBox({
      prompt: "Work date (M/D/YYYY)",
      value: new Date().toLocaleDateString("en-US"),
    });
    if (!dateStr) {
      return undefined;
    }
    const parsed = parseDateInput(dateStr);
    if (!parsed) {
      this.prompt.showErrorMessage("Invalid date. Use M/D/YYYY.");
      return undefined;
    }
    return toIsoDate(parsed);
  }

  private async pickHours(): Promise<number | undefined> {
    const hoursStr = await this.prompt.showInputBox({
      prompt: "Hours",
      validateInput: (v) => {
        const n = parseFloat(v);
        if (isNaN(n) || n <= 0) {
          return "Enter a positive number";
        }
        return null;
      },
    });
    if (!hoursStr) {
      return undefined;
    }
    return parseFloat(hoursStr);
  }

  private async pickRateCents(defaultRateCents: number): Promise<number | undefined> {
    const rateStr = await this.prompt.showInputBox({
      prompt: "Hourly rate (USD)",
      value: String(defaultRateCents / 100),
    });
    if (!rateStr) {
      return undefined;
    }
    return Math.round(parseFloat(rateStr) * 100);
  }

  private async resolveEntry(entryId?: number): Promise<TimeEntry | undefined> {
    if (entryId) {
      return this.entries.getById(entryId);
    }
    const picked = await this.prompt.showQuickPick(
      this.entries
        .listRecent(30)
        .filter((e) => !e.billed)
        .map((e) => ({
          label: `${e.workDate} — ${e.description} (${e.hoursDecimal.toFixed(2)}h)`,
          entry: e,
        })),
      { placeHolder: "Select entry to edit" }
    );
    return picked?.entry;
  }

  private async resolveEntryId(entryId?: number): Promise<number | undefined> {
    if (entryId) {
      return entryId;
    }
    const picked = await this.prompt.showQuickPick(
      this.entries
        .listRecent(30)
        .filter((e) => !e.billed)
        .map((e) => ({
          label: `${e.workDate} — ${e.description}`,
          id: e.id,
        })),
      { placeHolder: "Select entry to delete" }
    );
    return picked?.id;
  }
}
