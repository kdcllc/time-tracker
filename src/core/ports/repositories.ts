import {
  Client,
  CompanySettings,
  Invoice,
  InvoiceLine,
  Project,
  TimeEntry,
  WorkspaceMapping,
} from "../../types";

export interface ClientInput {
  slug: string;
  name: string;
  customerId: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  cityStateZip: string;
  phone: string;
  defaultRateCents: number;
}

export interface TimeEntryInput {
  clientId: number;
  projectId: number | null;
  workDate: string;
  description: string;
  hoursDecimal: number;
  rateCents: number;
  startedAt?: string | null;
  endedAt?: string | null;
  source: "timer" | "manual";
}

export interface InvoiceInput {
  clientId: number;
  invoiceNumber: string;
  invoiceDate: string;
  periodStart: string;
  periodEnd: string;
  rateCents: number;
  totalHours: number;
  totalCents: number;
  pdfRelativePath: string;
  createdAt: string;
}

export interface InvoiceLineInput {
  timeEntryId: number;
  workDate: string;
  description: string;
  hoursDecimal: number;
  lineTotalCents: number;
}

export interface IClientRepository {
  listActive(): Client[];
  listAll(): Client[];
  getById(id: number): Client | undefined;
  getBySlug(slug: string): Client | undefined;
  create(input: ClientInput): Client;
  update(id: number, input: ClientInput): void;
}

export interface IProjectRepository {
  listByClient(clientId: number): Project[];
  getById(id: number): Project | undefined;
  create(clientId: number, name: string): Project;
}

export interface ICompanyRepository {
  get(): CompanySettings;
  syncFromConfig(
    name: string,
    addressLine1: string,
    addressLine2: string,
    email: string,
    paymentInstructions: string
  ): void;
}

export interface IWorkspaceRepository {
  findForWorkspace(workspacePath: string): WorkspaceMapping | undefined;
  upsert(
    workspacePath: string,
    clientId: number,
    projectId: number | null,
    matchType: "basename" | "fullpath"
  ): void;
  listAll(): WorkspaceMapping[];
}

export interface ITimeEntryRepository {
  create(input: TimeEntryInput): TimeEntry;
  getById(id: number): TimeEntry | undefined;
  listUnbilledForClient(
    clientId: number,
    periodStart: string,
    periodEnd: string
  ): TimeEntry[];
  listRecent(limit?: number): TimeEntry[];
  listByClient(clientId: number, limit?: number): TimeEntry[];
  update(
    id: number,
    workDate: string,
    description: string,
    hoursDecimal: number,
    rateCents: number
  ): void;
  delete(id: number): void;
  markBilled(ids: number[]): void;
}

export interface IInvoiceRepository {
  nextSequence(clientSlug: string, year: number): number;
  create(input: InvoiceInput, lines: InvoiceLineInput[]): Invoice;
  getById(id: number): Invoice | undefined;
  listByClient(clientId: number): Invoice[];
  listAll(): Invoice[];
  getLines(invoiceId: number): InvoiceLine[];
}
