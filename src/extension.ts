import * as vscode from "vscode";
import { createContainer, AppContainer } from "./composition/container";

let app: AppContainer | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const output = vscode.window.createOutputChannel("Time Tracker");
  context.subscriptions.push(output);

  try {
    output.appendLine("Activating Time Tracker…");
    app = await createContainer(context, output);

    const provider = app.treeProvider;

    const activityTree = vscode.window.createTreeView("timeTracker.tree", {
      treeDataProvider: provider,
      showCollapseAll: true,
    });
    activityTree.message = "Add a client to get started";

    const explorerTree = vscode.window.createTreeView("timeTracker.explorer", {
      treeDataProvider: provider,
      showCollapseAll: true,
    });
    explorerTree.message = "Add a client to get started";

    context.subscriptions.push(activityTree, explorerTree);

    activityTree.onDidChangeVisibility((e) => {
      if (e.visible) {
        provider.refresh();
        output.appendLine("Time Tracker view visible (activity bar)");
      }
    });
    explorerTree.onDidChangeVisibility((e) => {
      if (e.visible) {
        provider.refresh();
        output.appendLine("Time Tracker view visible (explorer)");
      }
    });

    app.timer.setOnChange(() => provider.refresh());
    context.subscriptions.push(app.timer);

    app.registerCommands();

    const syncResult = await app.sync.pullThenPushIfNeeded();
    output.appendLine(`Sync on startup: ${syncResult}`);
    provider.refresh();
    setTimeout(() => provider.refresh(), 100);

    output.appendLine("Time Tracker ready — check Explorer → Time Tracker if the clock panel is empty.");

    void bootstrapWorkspace(app, output);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    output.appendLine(`Activation failed: ${message}`);
    if (err instanceof Error && err.stack) {
      output.appendLine(err.stack);
    }
    output.show(true);
    void vscode.window.showErrorMessage(
      `Time Tracker failed to start: ${message}. See Output → Time Tracker for details.`
    );
    throw err;
  }
}

async function bootstrapWorkspace(
  container: AppContainer,
  output: vscode.OutputChannel
): Promise<void> {
  try {
    await container.workspace.resolve();
    await container.workspace.promptLinkIfUnmapped();
    container.treeProvider.refresh();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    output.appendLine(`Workspace bootstrap: ${message}`);
  }
}

export function deactivate(): void {
  app?.dispose();
  app = undefined;
}
