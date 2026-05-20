import { ITimeEntryRepository, TimeEntryInput } from "../../core/ports";
import { DatabaseService } from "../database";
import { TimeEntry } from "../../types";

export type { TimeEntryInput };

interface EntryRow {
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

function mapRow(row: EntryRow): TimeEntry {
  return {
    id: row.id,
    clientId: row.client_id,
    projectId: row.project_id,
    workDate: row.work_date,
    description: row.description,
    hoursDecimal: row.hours_decimal,
    rateCents: row.rate_cents,
    lineTotalCents: row.line_total_cents,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    source: row.source,
    billed: row.billed,
  };
}

export class TimeEntryRepository implements ITimeEntryRepository {
  constructor(private readonly db: DatabaseService) {}

  create(input: TimeEntryInput): TimeEntry {
    const lineTotalCents = Math.round(input.hoursDecimal * input.rateCents);
    const id = this.db.insert(
      `INSERT INTO time_entries (client_id, project_id, work_date, description, hours_decimal, rate_cents, line_total_cents, started_at, ended_at, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.clientId,
        input.projectId,
        input.workDate,
        input.description,
        input.hoursDecimal,
        input.rateCents,
        lineTotalCents,
        input.startedAt ?? null,
        input.endedAt ?? null,
        input.source,
      ]
    );
    return this.getById(id)!;
  }

  getById(id: number): TimeEntry | undefined {
    const row = this.db.get<EntryRow>("SELECT * FROM time_entries WHERE id = ?", [id]);
    return row ? mapRow(row) : undefined;
  }

  listUnbilledForClient(clientId: number, periodStart: string, periodEnd: string): TimeEntry[] {
    return this.db
      .all<EntryRow>(
        `SELECT * FROM time_entries
         WHERE client_id = ? AND billed = 0 AND work_date >= ? AND work_date <= ?
         ORDER BY work_date, id`,
        [clientId, periodStart, periodEnd]
      )
      .map(mapRow);
  }

  listRecent(limit = 50): TimeEntry[] {
    return this.db
      .all<EntryRow>(
        "SELECT * FROM time_entries ORDER BY work_date DESC, id DESC LIMIT ?",
        [limit]
      )
      .map(mapRow);
  }

  listByClient(clientId: number, limit = 30): TimeEntry[] {
    return this.db
      .all<EntryRow>(
        "SELECT * FROM time_entries WHERE client_id = ? ORDER BY work_date DESC, id DESC LIMIT ?",
        [clientId, limit]
      )
      .map(mapRow);
  }

  update(
    id: number,
    workDate: string,
    description: string,
    hoursDecimal: number,
    rateCents: number
  ): void {
    const lineTotalCents = Math.round(hoursDecimal * rateCents);
    this.db.run(
      `UPDATE time_entries SET work_date = ?, description = ?, hours_decimal = ?, rate_cents = ?, line_total_cents = ?
       WHERE id = ? AND billed = 0`,
      [workDate, description, hoursDecimal, rateCents, lineTotalCents, id]
    );
  }

  delete(id: number): void {
    this.db.run("DELETE FROM time_entries WHERE id = ? AND billed = 0", [id]);
  }

  markBilled(ids: number[]): void {
    for (const id of ids) {
      this.db.run("UPDATE time_entries SET billed = 1 WHERE id = ?", [id]);
    }
  }
}
