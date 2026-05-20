export const SCHEMA_VERSION = 1;

export const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS schema_version (
    version INTEGER NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS company_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL,
    address_line1 TEXT NOT NULL,
    address_line2 TEXT NOT NULL,
    email TEXT NOT NULL,
    payment_instructions TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    customer_id TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    address_line1 TEXT NOT NULL DEFAULT '',
    address_line2 TEXT NOT NULL DEFAULT '',
    city_state_zip TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    default_rate_cents INTEGER NOT NULL DEFAULT 12500,
    is_active INTEGER NOT NULL DEFAULT 1
  );`,
  `CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    UNIQUE(client_id, name)
  );`,
  `CREATE TABLE IF NOT EXISTS workspace_mappings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_path TEXT NOT NULL,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
    match_type TEXT NOT NULL CHECK (match_type IN ('basename', 'fullpath')),
    UNIQUE(workspace_path, match_type)
  );`,
  `CREATE TABLE IF NOT EXISTS time_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id),
    project_id INTEGER REFERENCES projects(id),
    work_date TEXT NOT NULL,
    description TEXT NOT NULL,
    hours_decimal REAL NOT NULL,
    rate_cents INTEGER NOT NULL,
    line_total_cents INTEGER NOT NULL,
    started_at TEXT,
    ended_at TEXT,
    source TEXT NOT NULL CHECK (source IN ('timer', 'manual')),
    billed INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id),
    invoice_number TEXT NOT NULL UNIQUE,
    invoice_date TEXT NOT NULL,
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    rate_cents INTEGER NOT NULL,
    total_hours REAL NOT NULL,
    total_cents INTEGER NOT NULL,
    pdf_relative_path TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS invoice_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    time_entry_id INTEGER NOT NULL REFERENCES time_entries(id),
    work_date TEXT NOT NULL,
    description TEXT NOT NULL,
    hours_decimal REAL NOT NULL,
    line_total_cents INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_time_entries_client_date ON time_entries(client_id, work_date);`,
  `CREATE INDEX IF NOT EXISTS idx_time_entries_billed ON time_entries(billed);`,
  `CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);`,
];
