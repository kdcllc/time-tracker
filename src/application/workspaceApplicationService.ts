import {
  IClientRepository,
  IProjectRepository,
  IUserPrompt,
  IWorkspacePaths,
  IWorkspaceRepository,
} from "../core/ports";
import { WorkspaceContext } from "../core/domain/workspaceContext";
import { Client, Project } from "../types";
import { slugify } from "../utils/dates";
import { DataChangeNotifier } from "./dataChangeNotifier";

export class WorkspaceApplicationService {
  private currentContext: WorkspaceContext | null = null;

  constructor(
    private readonly workspaces: IWorkspaceRepository,
    private readonly clients: IClientRepository,
    private readonly projects: IProjectRepository,
    private readonly workspacePaths: IWorkspacePaths,
    private readonly prompt: IUserPrompt,
    private readonly changes: DataChangeNotifier
  ) {}

  getActiveWorkspacePath(): string | undefined {
    return this.workspacePaths.getActiveWorkspacePath();
  }

  getContext(): WorkspaceContext | null {
    return this.currentContext;
  }

  async resolve(): Promise<WorkspaceContext | null> {
    const workspacePath = this.getActiveWorkspacePath();
    if (!workspacePath) {
      this.currentContext = null;
      return null;
    }

    const mapping = this.workspaces.findForWorkspace(workspacePath);
    if (!mapping) {
      this.currentContext = null;
      return null;
    }

    const client = this.clients.getById(mapping.clientId);
    if (!client) {
      this.currentContext = null;
      return null;
    }

    const project = mapping.projectId
      ? this.projects.getById(mapping.projectId) ?? null
      : null;

    this.currentContext = { workspacePath, client, project };
    return this.currentContext;
  }

  async promptLinkWorkspace(): Promise<WorkspaceContext | null> {
    const workspacePath = this.getActiveWorkspacePath();
    if (!workspacePath) {
      await this.prompt.showWarningMessage("Open a workspace folder first.");
      return null;
    }

    const basename =
      workspacePath.split(/[/\\]/).filter(Boolean).pop() ?? workspacePath;
    const clients = this.clients.listActive();

    let client: Client | undefined;
    if (clients.length === 0) {
      const create = await this.prompt.showInformationMessage(
        `No clients yet. Create one for workspace "${basename}"?`,
        "Create Client"
      );
      if (create !== "Create Client") {
        return null;
      }
      client = await this.promptCreateClient(basename);
      if (!client) {
        return null;
      }
    } else {
      const picked = await this.prompt.showQuickPick(
        [
          ...clients.map((c) => ({
            label: c.name,
            description: c.slug,
            client: c,
          })),
          {
            label: "$(add) Create new client...",
            description: "",
            client: undefined as Client | undefined,
          },
        ],
        { placeHolder: `Link workspace "${basename}" to which client?` }
      );
      if (!picked) {
        return null;
      }
      client = picked.client ?? (await this.promptCreateClient(basename));
      if (!client) {
        return null;
      }
    }

    const project = await this.pickOrCreateProject(client.id, basename);
    if (project === undefined) {
      return null;
    }

    const matchType = await this.prompt.showQuickPick(
      [
        { label: "Folder name only", value: "basename" as const },
        { label: "Full path", value: "fullpath" as const },
      ],
      { placeHolder: "How should this workspace be matched?" }
    );
    if (!matchType) {
      return null;
    }

    const key = matchType.value === "basename" ? basename : workspacePath;
    this.workspaces.upsert(
      key,
      client.id,
      project?.id ?? null,
      matchType.value
    );

    this.currentContext = { workspacePath, client, project };
    this.changes.notify();
    await this.prompt.showInformationMessage(
      `Linked "${basename}" to ${client.name}${project ? ` / ${project.name}` : ""}`
    );
    return this.currentContext;
  }

  async promptLinkIfUnmapped(): Promise<void> {
    const workspacePath = this.getActiveWorkspacePath();
    if (!workspacePath) {
      return;
    }
    if (this.workspaces.findForWorkspace(workspacePath)) {
      return;
    }
    const link = await this.prompt.showInformationMessage(
      "Link this workspace to a client for time tracking?",
      "Link Now",
      "Later"
    );
    if (link === "Link Now") {
      await this.promptLinkWorkspace();
    }
  }

  private async pickOrCreateProject(
    clientId: number,
    basename: string
  ): Promise<Project | null | undefined> {
    const existing = this.projects.listByClient(clientId);
    if (existing.length > 0) {
      const projectPick = await this.prompt.showQuickPick(
        [
          ...existing.map((p) => ({ label: p.name, project: p })),
          {
            label: "$(add) Create new project...",
            project: undefined as Project | undefined,
          },
        ],
        { placeHolder: "Select project for this workspace" }
      );
      if (!projectPick) {
        return undefined;
      }
      if (projectPick.project) {
        return projectPick.project;
      }
      const name = await this.prompt.showInputBox({
        prompt: "Project name",
        value: basename,
      });
      if (!name?.trim()) {
        return undefined;
      }
      return this.projects.create(clientId, name.trim());
    }

    const name = await this.prompt.showInputBox({
      prompt: "Project name for this workspace",
      value: basename,
    });
    if (!name?.trim()) {
      return undefined;
    }
    return this.projects.create(clientId, name.trim());
  }

  private async promptCreateClient(basename: string): Promise<Client | undefined> {
    const name = await this.prompt.showInputBox({
      prompt: "Client company name",
      value: basename,
    });
    if (!name?.trim()) {
      return undefined;
    }
    const slug = slugify(name.trim());
    const rateStr = await this.prompt.showInputBox({
      prompt: "Default hourly rate (USD)",
      value: "125",
    });
    const rate = parseFloat(rateStr ?? "125");
    const defaultRateCents = Math.round((isNaN(rate) ? 125 : rate) * 100);

    const email = await this.prompt.showInputBox({ prompt: "Client email (optional)" });
    const customerId = await this.prompt.showInputBox({
      prompt: "Customer ID (optional)",
    });

    return this.clients.create({
      slug,
      name: name.trim(),
      customerId: customerId ?? "",
      email: email ?? "",
      addressLine1: "",
      addressLine2: "",
      cityStateZip: "",
      phone: "",
      defaultRateCents,
    });
  }
}
