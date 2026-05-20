import * as vscode from "vscode";
import { CompanyLogo } from "../../utils/companyLogo";
import { Client, InvoicePreviewLine } from "../../types";
import { CompanySettings } from "../../types";
import { InvoicePdfInput } from "../../pdf/invoicePdf";

export interface CompanyConfig {
  name: string;
  addressLine1: string;
  addressLine2: string;
  email: string;
  paymentInstructions: string;
  logoPath: string;
}

export interface TimeTrackerConfig {
  weekStartsOn: "monday" | "sunday";
  defaultWorkWeek: "previous" | "current";
  roundingMinutes: number;
  invoiceExportPath: string;
  syncEnabled: boolean;
  company: CompanyConfig;
}

export interface InvoicePreviewResult {
  lines: InvoicePreviewLine[];
}

export interface SavedInvoiceFile {
  absolutePath: string;
  relativePath: string;
}

export interface IExtensionConfiguration {
  get(): TimeTrackerConfig;
  updateCompany(company: CompanyConfig): Promise<void>;
  updateLogoPath(path: string): Promise<void>;
}

export interface IUserPrompt {
  showInformationMessage(
    message: string,
    ...items: string[]
  ): Thenable<string | undefined>;
  showWarningMessage(
    message: string,
    ...items: string[]
  ): Thenable<string | undefined>;
  showErrorMessage(message: string): void;
  showInputBox(options: vscode.InputBoxOptions): Thenable<string | undefined>;
  showQuickPick<T extends vscode.QuickPickItem>(
    items: readonly T[] | Thenable<readonly T[]>,
    options?: vscode.QuickPickOptions
  ): Thenable<T | undefined>;
  showOpenDialog(
    options: vscode.OpenDialogOptions
  ): Thenable<vscode.Uri[] | undefined>;
}

export interface IWorkspacePaths {
  getActiveWorkspacePath(): string | undefined;
}

export interface IInvoicePdfGenerator {
  generate(input: InvoicePdfInput): Promise<Uint8Array>;
}

export interface IInvoiceFileStorage {
  getInvoicesDirectory(): string;
  save(
    clientSlug: string,
    fileName: string,
    bytes: Uint8Array
  ): SavedInvoiceFile;
  copyToExport(sourcePath: string, fileName: string, year: number): void;
  exists(filePath: string): boolean;
  openExternal(filePath: string): Promise<void>;
  revealInvoicesFolder(): void;
}

export interface ICompanyLogoLoader {
  loadConfigured(): CompanyLogo | undefined;
  load(path: string): CompanyLogo | undefined;
  resolvePath(configPath: string): string | undefined;
}

export interface IInvoicePreview {
  show(
    client: Client,
    periodStart: string,
    periodEnd: string,
    rateCents: number,
    lines: InvoicePreviewLine[]
  ): Promise<InvoicePreviewResult | undefined>;
}

export type { CompanySettings, InvoicePdfInput };
