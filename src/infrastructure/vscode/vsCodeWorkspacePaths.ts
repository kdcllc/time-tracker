import * as vscode from "vscode";
import { IWorkspacePaths } from "../../core/ports";

export class VsCodeWorkspacePaths implements IWorkspacePaths {
  getActiveWorkspacePath(): string | undefined {
    return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  }
}
