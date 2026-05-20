import {
  IInvoiceRepository,
  InvoiceInput,
  InvoiceLineInput,
} from "../../core/ports";
import { DatabaseService } from "../database";
import { Invoice, InvoiceLine } from "../../types";

export type { InvoiceInput, InvoiceLineInput };

interface InvoiceRow {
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

interface InvoiceLineRow {
  id: number;
  invoice_id: number;
  time_entry_id: number;
  work_date: string;
  description: string;
  hours_decimal: number;
  line_total_cents: number;
}

function mapInvoice(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    clientId: row.client_id,
    invoiceNumber: row.invoice_number,
    invoiceDate: row.invoice_date,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    rateCents: row.rate_cents,
    totalHours: row.total_hours,
    totalCents: row.total_cents,
    pdfRelativePath: row.pdf_relative_path,
    createdAt: row.created_at,
  };
}

function mapLine(row: InvoiceLineRow): InvoiceLine {
  return {
    id: row.id,
    invoiceId: row.invoice_id,
    timeEntryId: row.time_entry_id,
    workDate: row.work_date,
    description: row.description,
    hoursDecimal: row.hours_decimal,
    lineTotalCents: row.line_total_cents,
  };
}

export class InvoiceRepository implements IInvoiceRepository {
  constructor(private readonly db: DatabaseService) {}

  nextSequence(clientSlug: string, year: number): number {
    const prefix = `${clientSlug}-${year}`;
    const rows = this.db.all<{ invoice_number: string }>(
      "SELECT invoice_number FROM invoices WHERE invoice_number LIKE ?",
      [`${prefix}%`]
    );
    let max = 0;
    for (const row of rows) {
      const suffix = row.invoice_number.slice(prefix.length);
      const num = parseInt(suffix, 10);
      if (!isNaN(num) && num > max) {
        max = num;
      }
    }
    return max + 1;
  }

  create(input: InvoiceInput, lines: InvoiceLineInput[]): Invoice {
    const id = this.db.insert(
      `INSERT INTO invoices (client_id, invoice_number, invoice_date, period_start, period_end, rate_cents, total_hours, total_cents, pdf_relative_path, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.clientId,
        input.invoiceNumber,
        input.invoiceDate,
        input.periodStart,
        input.periodEnd,
        input.rateCents,
        input.totalHours,
        input.totalCents,
        input.pdfRelativePath,
        input.createdAt,
      ]
    );
    for (const line of lines) {
      this.db.insert(
        `INSERT INTO invoice_lines (invoice_id, time_entry_id, work_date, description, hours_decimal, line_total_cents)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, line.timeEntryId, line.workDate, line.description, line.hoursDecimal, line.lineTotalCents]
      );
    }
    return this.getById(id)!;
  }

  getById(id: number): Invoice | undefined {
    const row = this.db.get<InvoiceRow>("SELECT * FROM invoices WHERE id = ?", [id]);
    return row ? mapInvoice(row) : undefined;
  }

  listByClient(clientId: number): Invoice[] {
    return this.db
      .all<InvoiceRow>(
        "SELECT * FROM invoices WHERE client_id = ? ORDER BY created_at DESC",
        [clientId]
      )
      .map(mapInvoice);
  }

  listAll(): Invoice[] {
    return this.db
      .all<InvoiceRow>("SELECT * FROM invoices ORDER BY created_at DESC")
      .map(mapInvoice);
  }

  getLines(invoiceId: number): InvoiceLine[] {
    return this.db
      .all<InvoiceLineRow>(
        "SELECT * FROM invoice_lines WHERE invoice_id = ? ORDER BY work_date",
        [invoiceId]
      )
      .map(mapLine);
  }
}
