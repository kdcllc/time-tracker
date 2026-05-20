import * as vscode from "vscode";
import { CompanyConfig, IExtensionConfiguration, TimeTrackerConfig } from "../../core/ports";
import { DEFAULT_COMPANY } from "../../config/companyDefaults";

export class VsCodeExtensionConfiguration implements IExtensionConfiguration {
  get(): TimeTrackerConfig {
    const config = vscode.workspace.getConfiguration("timeTracker");
    return {
      weekStartsOn: config.get<"monday" | "sunday">("weekStartsOn", "monday"),
      defaultWorkWeek: config.get<"previous" | "current">("defaultWorkWeek", "previous"),
      roundingMinutes: config.get<number>("roundingMinutes", 0),
      invoiceExportPath: config.get<string>("invoiceExportPath", "").trim(),
      syncEnabled: config.get<boolean>("sync.enabled", true),
      company: {
        name: config.get<string>("company.name", DEFAULT_COMPANY.name),
        addressLine1: config.get<string>("company.addressLine1", DEFAULT_COMPANY.addressLine1),
        addressLine2: config.get<string>("company.addressLine2", DEFAULT_COMPANY.addressLine2),
        email: config.get<string>("company.email", DEFAULT_COMPANY.email),
        paymentInstructions: config.get<string>(
          "company.paymentInstructions",
          DEFAULT_COMPANY.paymentInstructions
        ),
        logoPath: config.get<string>("company.logoPath", "").trim(),
      },
    };
  }

  async updateCompany(company: CompanyConfig): Promise<void> {
    const config = vscode.workspace.getConfiguration("timeTracker");
    const target = vscode.ConfigurationTarget.Global;
    await config.update("company.name", company.name, target);
    await config.update("company.addressLine1", company.addressLine1, target);
    await config.update("company.addressLine2", company.addressLine2, target);
    await config.update("company.email", company.email, target);
    await config.update(
      "company.paymentInstructions",
      company.paymentInstructions,
      target
    );
  }

  async updateLogoPath(path: string): Promise<void> {
    const config = vscode.workspace.getConfiguration("timeTracker");
    await config.update("company.logoPath", path, vscode.ConfigurationTarget.Global);
  }
}
