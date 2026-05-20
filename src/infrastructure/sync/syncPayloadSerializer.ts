import { DatabaseService } from "../../db/database";
import {
  ISyncPayloadSerializer,
  SYNC_PAYLOAD_SCHEMA_VERSION,
  SyncCompanyRow,
  SyncClientRow,
  SyncInvoiceLineRow,
  SyncInvoiceRow,
  SyncProjectRow,
  SyncTimeEntryRow,
  SyncWorkspaceMappingRow,
  TimeTrackerSyncPayload,
} from "../../core/ports/sync";

export class SyncPayloadSerializer implements ISyncPayloadSerializer {
  constructor(private readonly database: DatabaseService) {}

  exportPayload(): TimeTrackerSyncPayload {
    const company = this.database.get<SyncCompanyRow>(
      "SELECT id, name, address_line1, address_line2, email, payment_instructions FROM company_settings WHERE id = 1"
    );

    const clients = this.database.all<SyncClientRow>(
      "SELECT id, slug, name, customer_id, email, address_line1, address_line2, city_state_zip, phone, default_rate_cents, is_active FROM clients ORDER BY id"
    );

    const projects = this.database.all<SyncProjectRow>(
      "SELECT id, client_id, name, is_active FROM projects ORDER BY id"
    );

    const workspaceMappings = this.database
      .all<SyncWorkspaceMappingRow>(
        "SELECT id, workspace_path, client_id, project_id, match_type FROM workspace_mappings WHERE match_type = 'basename' ORDER BY id"
      );

    const timeEntries = this.database.all<SyncTimeEntryRow>(
      `SELECT id, client_id, project_id, work_date, description, hours_decimal, rate_cents, line_total_cents,
       started_at, ended_at, source, billed FROM time_entries ORDER BY id`
    );

    const invoices = this.database.all<SyncInvoiceRow>(
      `SELECT id, client_id, invoice_number, invoice_date, period_start, period_end, rate_cents,
       total_hours, total_cents, pdf_relative_path, created_at FROM invoices ORDER BY id`
    );

    const invoiceLines = this.database.all<SyncInvoiceLineRow>(
      `SELECT id, invoice_id, time_entry_id, work_date, description, hours_decimal, line_total_cents
       FROM invoice_lines ORDER BY id`
    );

    return {
      schemaVersion: SYNC_PAYLOAD_SCHEMA_VERSION,
      company: company ?? null,
      clients,
      projects,
      workspaceMappings,
      timeEntries,
      invoices,
      invoiceLines,
    };
  }

  importPayload(payload: TimeTrackerSyncPayload): void {
    if (payload.schemaVersion !== SYNC_PAYLOAD_SCHEMA_VERSION) {
      throw new Error(
        `Unsupported sync payload schema version ${payload.schemaVersion}. Expected ${SYNC_PAYLOAD_SCHEMA_VERSION}.`
      );
    }

    this.database.transaction(() => {
      this.database.run("DELETE FROM invoice_lines", [], false);
      this.database.run("DELETE FROM invoices", [], false);
      this.database.run("DELETE FROM time_entries", [], false);
      this.database.run("DELETE FROM workspace_mappings", [], false);
      this.database.run("DELETE FROM projects", [], false);
      this.database.run("DELETE FROM clients", [], false);
      this.database.run("DELETE FROM company_settings", [], false);

      if (payload.company) {
        const c = payload.company;
        this.database.run(
          `INSERT INTO company_settings (id, name, address_line1, address_line2, email, payment_instructions)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [c.id, c.name, c.address_line1, c.address_line2, c.email, c.payment_instructions],
          false
        );
      }

      for (const c of payload.clients) {
        this.database.run(
          `INSERT INTO clients (id, slug, name, customer_id, email, address_line1, address_line2, city_state_zip, phone, default_rate_cents, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id,
            c.slug,
            c.name,
            c.customer_id,
            c.email,
            c.address_line1,
            c.address_line2,
            c.city_state_zip,
            c.phone,
            c.default_rate_cents,
            c.is_active,
          ],
          false
        );
      }

      for (const p of payload.projects) {
        this.database.run(
          "INSERT INTO projects (id, client_id, name, is_active) VALUES (?, ?, ?, ?)",
          [p.id, p.client_id, p.name, p.is_active],
          false
        );
      }

      for (const m of payload.workspaceMappings) {
        if (m.match_type !== "basename") {
          continue;
        }
        this.database.run(
          "INSERT INTO workspace_mappings (id, workspace_path, client_id, project_id, match_type) VALUES (?, ?, ?, ?, ?)",
          [m.id, m.workspace_path, m.client_id, m.project_id, m.match_type],
          false
        );
      }

      for (const e of payload.timeEntries) {
        this.database.run(
          `INSERT INTO time_entries (id, client_id, project_id, work_date, description, hours_decimal, rate_cents, line_total_cents, started_at, ended_at, source, billed)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            e.id,
            e.client_id,
            e.project_id,
            e.work_date,
            e.description,
            e.hours_decimal,
            e.rate_cents,
            e.line_total_cents,
            e.started_at,
            e.ended_at,
            e.source,
            e.billed,
          ],
          false
        );
      }

      for (const inv of payload.invoices) {
        this.database.run(
          `INSERT INTO invoices (id, client_id, invoice_number, invoice_date, period_start, period_end, rate_cents, total_hours, total_cents, pdf_relative_path, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            inv.id,
            inv.client_id,
            inv.invoice_number,
            inv.invoice_date,
            inv.period_start,
            inv.period_end,
            inv.rate_cents,
            inv.total_hours,
            inv.total_cents,
            inv.pdf_relative_path,
            inv.created_at,
          ],
          false
        );
      }

      for (const line of payload.invoiceLines) {
        this.database.run(
          `INSERT INTO invoice_lines (id, invoice_id, time_entry_id, work_date, description, hours_decimal, line_total_cents)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            line.id,
            line.invoice_id,
            line.time_entry_id,
            line.work_date,
            line.description,
            line.hours_decimal,
            line.line_total_cents,
          ],
          false
        );
      }
    });
  }
}
