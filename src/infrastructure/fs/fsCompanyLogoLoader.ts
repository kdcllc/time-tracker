import { ICompanyLogoLoader } from "../../core/ports";
import { CompanyLogo, loadCompanyLogo, resolveLogoPath } from "../../utils/companyLogo";
import { IExtensionConfiguration } from "../../core/ports";

export class FsCompanyLogoLoader implements ICompanyLogoLoader {
  constructor(private readonly configuration: IExtensionConfiguration) {}

  loadConfigured(): CompanyLogo | undefined {
    return this.load(this.configuration.get().company.logoPath);
  }

  load(path: string): CompanyLogo | undefined {
    return loadCompanyLogo(path);
  }

  resolvePath(configPath: string): string | undefined {
    return resolveLogoPath(configPath);
  }
}
