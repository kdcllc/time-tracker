import * as vscode from "vscode";
import { DatabaseService } from "../db/database";
import { CompanyRepository } from "../db/repositories/companyRepository";
import { ClientRepository } from "../db/repositories/clientRepository";
import { ProjectRepository } from "../db/repositories/projectRepository";
import { WorkspaceRepository } from "../db/repositories/workspaceRepository";
import { TimeEntryRepository } from "../db/repositories/timeEntryRepository";
import { InvoiceRepository } from "../db/repositories/invoiceRepository";
import { ClientApplicationService } from "../application/clientApplicationService";
import { CompanyApplicationService } from "../application/companyApplicationService";
import { DataChangeNotifier } from "../application/dataChangeNotifier";
import { InvoiceApplicationService } from "../application/invoiceApplicationService";
import { ProjectApplicationService } from "../application/projectApplicationService";
import { SyncApplicationService } from "../application/syncApplicationService";
import { TimeEntryApplicationService } from "../application/timeEntryApplicationService";
import { TimerApplicationService } from "../application/timerApplicationService";
import { WorkspaceApplicationService } from "../application/workspaceApplicationService";
import { FsCompanyLogoLoader } from "../infrastructure/fs/fsCompanyLogoLoader";
import { FsInvoiceFileStorage } from "../infrastructure/fs/fsInvoiceFileStorage";
import { PdfLibInvoiceGenerator } from "../infrastructure/pdf/pdfLibInvoiceGenerator";
import { SyncPayloadSerializer } from "../infrastructure/sync/syncPayloadSerializer";
import { VsCodeExtensionConfiguration } from "../infrastructure/vscode/vsCodeExtensionConfiguration";
import { VsCodeInvoicePreview } from "../infrastructure/vscode/vsCodeInvoicePreview";
import { VsCodeUserPrompt } from "../infrastructure/vscode/vsCodeUserPrompt";
import { VsCodeWorkspacePaths } from "../infrastructure/vscode/vsCodeWorkspacePaths";
import { ISyncCoordinator } from "../core/ports/sync";
import { CommandHandlers, CommandRegistry } from "../presentation/commandRegistry";
import { TimeTrackerTreeProvider } from "../views/treeDataProvider";

export interface AppContainer {
  database: DatabaseService;
  sync: ISyncCoordinator;
  handlers: CommandHandlers;
  timer: TimerApplicationService;
  workspace: WorkspaceApplicationService;
  treeProvider: TimeTrackerTreeProvider;
  registerCommands(): void;
  dispose(): void;
}

export async function createContainer(
  context: vscode.ExtensionContext,
  output?: vscode.OutputChannel
): Promise<AppContainer> {
  const database = new DatabaseService(context, context.extensionPath);
  await database.initialize();

  const configuration = new VsCodeExtensionConfiguration();
  const prompt = new VsCodeUserPrompt();
  const workspacePaths = new VsCodeWorkspacePaths();

  const companyRepo = new CompanyRepository(database);
  const clientRepo = new ClientRepository(database);
  const projectRepo = new ProjectRepository(database);
  const workspaceRepo = new WorkspaceRepository(database);
  const timeEntryRepo = new TimeEntryRepository(database);
  const invoiceRepo = new InvoiceRepository(database);

  const syncSerializer = new SyncPayloadSerializer(database);
  const sync = new SyncApplicationService(context.globalState, syncSerializer, output);
  sync.registerForSettingsSync();

  const changes = new DataChangeNotifier(sync);

  const logoLoader = new FsCompanyLogoLoader(configuration);
  const pdfGenerator = new PdfLibInvoiceGenerator();
  const invoiceStorage = new FsInvoiceFileStorage(database.invoicesDir, configuration);
  const invoicePreview = new VsCodeInvoicePreview();

  const workspace = new WorkspaceApplicationService(
    workspaceRepo,
    clientRepo,
    projectRepo,
    workspacePaths,
    prompt,
    changes
  );

  const companyService = new CompanyApplicationService(
    configuration,
    companyRepo,
    logoLoader,
    prompt,
    changes
  );
  companyService.syncCompanyToDatabase();

  const handlers: CommandHandlers = {
    timer: new TimerApplicationService(
      timeEntryRepo,
      clientRepo,
      workspace,
      configuration,
      prompt,
      changes
    ),
    workspace,
    clients: new ClientApplicationService(clientRepo, prompt, changes),
    projects: new ProjectApplicationService(clientRepo, projectRepo, prompt, changes),
    entries: new TimeEntryApplicationService(clientRepo, projectRepo, timeEntryRepo, prompt, changes),
    invoices: new InvoiceApplicationService(
      configuration,
      companyRepo,
      clientRepo,
      timeEntryRepo,
      invoiceRepo,
      pdfGenerator,
      invoiceStorage,
      invoicePreview,
      logoLoader,
      prompt,
      changes
    ),
    company: companyService,
    tree: new TimeTrackerTreeProvider(clientRepo, projectRepo, timeEntryRepo, invoiceRepo),
    sync,
  };

  return {
    database,
    sync,
    handlers,
    timer: handlers.timer,
    workspace: handlers.workspace,
    treeProvider: handlers.tree,
    registerCommands() {
      new CommandRegistry(context, handlers).registerAll();
    },
    dispose() {
      database.dispose();
    },
  };
}
