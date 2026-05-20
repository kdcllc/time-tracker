import * as vscode from "vscode";
import { ClientApplicationService } from "../application/clientApplicationService";
import { CompanyApplicationService } from "../application/companyApplicationService";
import { InvoiceApplicationService } from "../application/invoiceApplicationService";
import { ProjectApplicationService } from "../application/projectApplicationService";
import { TimeEntryApplicationService } from "../application/timeEntryApplicationService";
import { TimerApplicationService } from "../application/timerApplicationService";
import { WorkspaceApplicationService } from "../application/workspaceApplicationService";
import { ISyncCoordinator } from "../core/ports/sync";
import { getTreeItemMeta } from "../views/treeDataProvider";
import { TimeTrackerTreeProvider } from "../views/treeDataProvider";

export interface CommandHandlers {
  timer: TimerApplicationService;
  workspace: WorkspaceApplicationService;
  clients: ClientApplicationService;
  projects: ProjectApplicationService;
  entries: TimeEntryApplicationService;
  invoices: InvoiceApplicationService;
  company: CompanyApplicationService;
  tree: TimeTrackerTreeProvider;
  sync: ISyncCoordinator;
}

export class CommandRegistry {
  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly handlers: CommandHandlers
  ) {}

  registerAll(): void {
    const refresh = () => this.handlers.tree.refresh();

    const register = (id: string, handler: () => void | Promise<void>) => {
      this.context.subscriptions.push(
        vscode.commands.registerCommand(id, async () => {
          await handler();
          refresh();
        })
      );
    };

    const treeDataId = (args: unknown[]): number | undefined => {
      const item = args[1] as vscode.TreeItem | undefined;
      return item ? getTreeItemMeta(item)?.dataId : undefined;
    };

    register("timeTracker.startTimer", () => this.handlers.timer.start());
    register("timeTracker.stopTimer", () => this.handlers.timer.stop());
    register("timeTracker.discardTimer", () => this.handlers.timer.discard());

    register("timeTracker.addManualEntry", () =>
      this.handlers.entries.addManualEntry(
        this.handlers.workspace.getContext()?.client.id
      )
    );

    this.context.subscriptions.push(
      vscode.commands.registerCommand("timeTracker.editEntry", async (...args: unknown[]) => {
        await this.handlers.entries.editEntry(treeDataId(args));
        refresh();
      })
    );

    this.context.subscriptions.push(
      vscode.commands.registerCommand("timeTracker.deleteEntry", async (...args: unknown[]) => {
        await this.handlers.entries.deleteEntry(treeDataId(args));
        refresh();
      })
    );

    register("timeTracker.addClient", () => this.handlers.clients.addClient());

    this.context.subscriptions.push(
      vscode.commands.registerCommand("timeTracker.editClient", async (...args: unknown[]) => {
        await this.handlers.clients.editClient(treeDataId(args));
        refresh();
      })
    );

    this.context.subscriptions.push(
      vscode.commands.registerCommand("timeTracker.addProject", async (...args: unknown[]) => {
        await this.handlers.projects.addProject(treeDataId(args));
        refresh();
      })
    );

    register("timeTracker.linkWorkspace", () => {
      void this.handlers.workspace.promptLinkWorkspace();
    });

    register("timeTracker.generateInvoice", () =>
      this.handlers.invoices.generateInvoice(
        this.handlers.workspace.getContext()?.client.id
      )
    );

    this.context.subscriptions.push(
      vscode.commands.registerCommand("timeTracker.openInvoice", async (...args: unknown[]) => {
        const id = treeDataId(args);
        if (id) {
          await this.handlers.invoices.openInvoice(id);
        }
        refresh();
      })
    );

    register("timeTracker.openInvoicesFolder", () =>
      this.handlers.invoices.revealInvoicesFolder()
    );
    register("timeTracker.editCompanySettings", () =>
      this.handlers.company.editCompanySettings()
    );
    register("timeTracker.setCompanyLogo", () => this.handlers.company.setCompanyLogo());
    register("timeTracker.syncNow", () => this.handlers.sync.syncNow());
    register("timeTracker.showLastSync", () => {
      const meta = this.handlers.sync.getLastSyncMeta();
      const local = this.handlers.sync.getLocalUpdatedAt();
      if (!meta?.updatedAt) {
        void vscode.window.showInformationMessage(
          "No sync data yet. Enable VS Code Settings Sync and add clients or entries."
        );
        return;
      }
      void vscode.window.showInformationMessage(
        `Last synced: ${meta.updatedAt}${local ? ` (local marker: ${local})` : ""}`
      );
    });
    register("timeTracker.refresh", () => refresh());
  }
}
