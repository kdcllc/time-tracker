import * as vscode from "vscode";
import { IUserPrompt } from "../../core/ports";

export class VsCodeUserPrompt implements IUserPrompt {
  showInformationMessage(message: string, ...items: string[]) {
    return vscode.window.showInformationMessage(message, ...items);
  }

  showWarningMessage(message: string, ...items: string[]) {
    return vscode.window.showWarningMessage(message, ...items);
  }

  showErrorMessage(message: string): void {
    void vscode.window.showErrorMessage(message);
  }

  showInputBox(options: vscode.InputBoxOptions) {
    return vscode.window.showInputBox(options);
  }

  showQuickPick<T extends vscode.QuickPickItem>(
    items: readonly T[] | Thenable<readonly T[]>,
    options?: vscode.QuickPickOptions
  ) {
    return vscode.window.showQuickPick(items, options);
  }

  showOpenDialog(options: vscode.OpenDialogOptions) {
    return vscode.window.showOpenDialog(options);
  }
}
