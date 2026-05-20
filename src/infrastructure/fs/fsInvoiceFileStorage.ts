import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as vscode from "vscode";
import { IExtensionConfiguration, IInvoiceFileStorage, SavedInvoiceFile } from "../../core/ports";

export class FsInvoiceFileStorage implements IInvoiceFileStorage {
  constructor(
    private readonly invoicesDir: string,
    private readonly configuration: IExtensionConfiguration
  ) {}

  getInvoicesDirectory(): string {
    return this.invoicesDir;
  }

  save(clientSlug: string, fileName: string, bytes: Uint8Array): SavedInvoiceFile {
    const clientDir = path.join(this.invoicesDir, clientSlug);
    if (!fs.existsSync(clientDir)) {
      fs.mkdirSync(clientDir, { recursive: true });
    }
    const absolutePath = path.join(clientDir, fileName);
    fs.writeFileSync(absolutePath, bytes);
    return {
      absolutePath,
      relativePath: path.join(clientSlug, fileName),
    };
  }

  copyToExport(sourcePath: string, fileName: string, year: number): void {
    const exportRoot = this.expandHome(this.configuration.get().invoiceExportPath);
    if (!exportRoot) {
      return;
    }
    const yearDir = path.join(exportRoot, String(year));
    if (!fs.existsSync(yearDir)) {
      fs.mkdirSync(yearDir, { recursive: true });
    }
    fs.copyFileSync(sourcePath, path.join(yearDir, fileName));
  }

  exists(filePath: string): boolean {
    return fs.existsSync(filePath);
  }

  async openExternal(filePath: string): Promise<void> {
    await vscode.env.openExternal(vscode.Uri.file(filePath));
  }

  revealInvoicesFolder(): void {
    void vscode.commands.executeCommand(
      "revealFileInOS",
      vscode.Uri.file(this.invoicesDir)
    );
  }

  private expandHome(p: string): string {
    return p.replace(/^~/, os.homedir());
  }
}
