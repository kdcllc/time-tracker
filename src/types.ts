export interface CompanySettings {
  id: number;
  name: string;
  addressLine1: string;
  addressLine2: string;
  email: string;
  paymentInstructions: string;
}

export interface Client {
  id: number;
  slug: string;
  name: string;
  customerId: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  cityStateZip: string;
  phone: string;
  defaultRateCents: number;
  isActive: number;
}

export interface Project {
  id: number;
  clientId: number;
  name: string;
  isActive: number;
}

export interface WorkspaceMapping {
  id: number;
  workspacePath: string;
  clientId: number;
  projectId: number | null;
  matchType: "basename" | "fullpath";
}

export interface TimeEntry {
  id: number;
  clientId: number;
  projectId: number | null;
  workDate: string;
  description: string;
  hoursDecimal: number;
  rateCents: number;
  lineTotalCents: number;
  startedAt: string | null;
  endedAt: string | null;
  source: "timer" | "manual";
  billed: number;
}

export interface Invoice {
  id: number;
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

export interface InvoiceLine {
  id: number;
  invoiceId: number;
  timeEntryId: number;
  workDate: string;
  description: string;
  hoursDecimal: number;
  lineTotalCents: number;
}

export interface ActiveTimer {
  clientId: number;
  projectId: number | null;
  clientName: string;
  projectName: string | null;
  description: string;
  startedAt: Date;
}

export interface InvoicePreviewLine {
  timeEntryId: number;
  workDate: string;
  description: string;
  hoursDecimal: number;
  lineTotalCents: number;
  included: boolean;
}

export interface WeekRange {
  start: string;
  end: string;
}
