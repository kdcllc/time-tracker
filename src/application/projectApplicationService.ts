import { IClientRepository, IProjectRepository, IUserPrompt } from "../core/ports";
import { DataChangeNotifier } from "./dataChangeNotifier";

export class ProjectApplicationService {
  constructor(
    private readonly clients: IClientRepository,
    private readonly projects: IProjectRepository,
    private readonly prompt: IUserPrompt,
    private readonly changes: DataChangeNotifier
  ) {}

  async addProject(clientId?: number): Promise<void> {
    const cid = await this.resolveClientId(clientId);
    if (!cid) {
      return;
    }

    const name = await this.prompt.showInputBox({ prompt: "Project name" });
    if (!name?.trim()) {
      return;
    }
    this.projects.create(cid, name.trim());
    this.changes.notify();
    await this.prompt.showInformationMessage(`Project "${name.trim()}" added.`);
  }

  private async resolveClientId(clientId?: number): Promise<number | undefined> {
    if (clientId) {
      return clientId;
    }
    const picked = await this.prompt.showQuickPick(
      this.clients.listActive().map((c) => ({ label: c.name, id: c.id })),
      { placeHolder: "Select client" }
    );
    return picked?.id;
  }
}
