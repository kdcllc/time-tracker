export const SYNC_PAYLOAD_SCHEMA_VERSION = 1;
export const SYNC_PAYLOAD_KEY = "timeTracker.syncPayload";
export const SYNC_META_KEY = "timeTracker.syncMeta";
export const LOCAL_UPDATED_AT_KEY = "timeTracker.localUpdatedAt";
export const SYNC_KEYS = [SYNC_PAYLOAD_KEY, SYNC_META_KEY] as const;

export const SYNC_SIZE_WARN_BYTES = 1_000_000;

export interface SyncMeta {
  updatedAt: string;
  schemaVersion: number;
  payloadBytes?: number;
}

export interface SyncCompanyRow {
  id: number;
  name: string;
  address_line1: string;
  address_line2: string;
  email: string;
  payment_instructions: string;
}

export interface SyncClientRow {
  id: number;
  slug: string;
  name: string;
  customer_id: string;
  email: string;
  address_line1: string;
  address_line2: string;
  city_state_zip: string;
  phone: string;
  default_rate_cents: number;
  is_active: number;
}

export interface SyncProjectRow {
  id: number;
  client_id: number;
  name: string;
  is_active: number;
}

export interface SyncWorkspaceMappingRow {
  id: number;
  workspace_path: string;
  client_id: number;
  project_id: number | null;
  match_type: "basename" | "fullpath";
}

export interface SyncTimeEntryRow {
  id: number;
  client_id: number;
  project_id: number | null;
  work_date: string;
  description: string;
  hours_decimal: number;
  rate_cents: number;
  line_total_cents: number;
  started_at: string | null;
  ended_at: string | null;
  source: "timer" | "manual";
  billed: number;
}

export interface SyncInvoiceRow {
  id: number;
  client_id: number;
  invoice_number: string;
  invoice_date: string;
  period_start: string;
  period_end: string;
  rate_cents: number;
  total_hours: number;
  total_cents: number;
  pdf_relative_path: string;
  created_at: string;
}

export interface SyncInvoiceLineRow {
  id: number;
  invoice_id: number;
  time_entry_id: number;
  work_date: string;
  description: string;
  hours_decimal: number;
  line_total_cents: number;
}

export interface TimeTrackerSyncPayload {
  schemaVersion: number;
  company: SyncCompanyRow | null;
  clients: SyncClientRow[];
  projects: SyncProjectRow[];
  workspaceMappings: SyncWorkspaceMappingRow[];
  timeEntries: SyncTimeEntryRow[];
  invoices: SyncInvoiceRow[];
  invoiceLines: SyncInvoiceLineRow[];
}

export interface ISyncPayloadSerializer {
  exportPayload(): TimeTrackerSyncPayload;
  importPayload(payload: TimeTrackerSyncPayload): void;
}

export type SyncPullResult =
  | "imported"
  | "local_current"
  | "disabled"
  | "no_remote"
  | "pushed";

export interface ISyncCoordinator {
  registerForSettingsSync(): void;
  pullIfRemoteNewer(): Promise<"imported" | "local_current" | "disabled" | "no_remote">;
  pullThenPushIfNeeded(): Promise<SyncPullResult>;
  pushNow(): Promise<void>;
  syncNow(): Promise<void>;
  schedulePush(): void;
  getLastSyncMeta(): SyncMeta | undefined;
  getLocalUpdatedAt(): string | undefined;
}
