import * as fs from "fs";
import * as path from "path";
import initSqlJs from "sql.js";

type SqlJsDatabase = InstanceType<Awaited<ReturnType<typeof initSqlJs>>["Database"]>;
import * as vscode from "vscode";
import { DEFAULT_COMPANY } from "../config/companyDefaults";
import { MIGRATIONS, SCHEMA_VERSION } from "./migrations";

export class DatabaseService {
  private db: SqlJsDatabase | null = null;
  private dbPath: string;
  private dataDir: string;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(
    context: vscode.ExtensionContext,
    private readonly extensionPath: string
  ) {
    this.dataDir = path.join(context.globalStorageUri.fsPath, "time-tracker");
    this.dbPath = path.join(this.dataDir, "time-tracker.db");
  }

  get invoicesDir(): string {
    return path.join(this.dataDir, "invoices");
  }

  private resolveWasmPath(file: string): string {
    const candidates = [
      path.join(this.extensionPath, "dist", file),
      path.join(this.extensionPath, "node_modules", "sql.js", "dist", file),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    throw new Error(
      `sql.js WASM not found (looked in dist/ and node_modules/). Run "npm run compile" in the extension folder.`
    );
  }

  async initialize(): Promise<void> {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    if (!fs.existsSync(this.invoicesDir)) {
      fs.mkdirSync(this.invoicesDir, { recursive: true });
    }

    const SQL = await initSqlJs({
      locateFile: (file) => this.resolveWasmPath(file),
    });

    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      this.db = new SQL.Database();
    }

    this.runMigrations();
    this.scheduleSave();
  }

  private runMigrations(): void {
    const db = this.getDb();
    for (const sql of MIGRATIONS) {
      db.run(sql);
    }

    const versionRow = db.exec("SELECT version FROM schema_version LIMIT 1");
    if (versionRow.length === 0 || versionRow[0].values.length === 0) {
      db.run("INSERT INTO schema_version (version) VALUES (?)", [SCHEMA_VERSION]);
      this.seedCompanySettings();
    }
    this.ensureCompanySettingsFromConfig();
  }

  private getCompanyConfigValues(): string[] {
    const config = vscode.workspace.getConfiguration("timeTracker");
    return [
      config.get<string>("company.name", DEFAULT_COMPANY.name),
      config.get<string>("company.addressLine1", DEFAULT_COMPANY.addressLine1),
      config.get<string>("company.addressLine2", DEFAULT_COMPANY.addressLine2),
      config.get<string>("company.email", DEFAULT_COMPANY.email),
      config.get<string>("company.paymentInstructions", DEFAULT_COMPANY.paymentInstructions),
    ];
  }

  private seedCompanySettings(): void {
    const db = this.getDb();
    const [name, addressLine1, addressLine2, email, paymentInstructions] =
      this.getCompanyConfigValues();
    db.run(
      `INSERT OR IGNORE INTO company_settings (id, name, address_line1, address_line2, email, payment_instructions)
       VALUES (1, ?, ?, ?, ?, ?)`,
      [name, addressLine1, addressLine2, email, paymentInstructions]
    );
  }

  private ensureCompanySettingsFromConfig(): void {
    const db = this.getDb();
    const row = this.get<{ name: string }>("SELECT name FROM company_settings WHERE id = 1");
    if (!row || !row.name?.trim()) {
      const [name, addressLine1, addressLine2, email, paymentInstructions] =
        this.getCompanyConfigValues();
      if (row) {
        db.run(
          `UPDATE company_settings SET name = ?, address_line1 = ?, address_line2 = ?, email = ?, payment_instructions = ? WHERE id = 1`,
          [name, addressLine1, addressLine2, email, paymentInstructions]
        );
      } else {
        db.run(
          `INSERT INTO company_settings (id, name, address_line1, address_line2, email, payment_instructions)
           VALUES (1, ?, ?, ?, ?, ?)`,
          [name, addressLine1, addressLine2, email, paymentInstructions]
        );
      }
      this.persist();
    }
  }

  getDb(): SqlJsDatabase {
    if (!this.db) {
      throw new Error("Database not initialized");
    }
    return this.db;
  }

  run(sql: string, params: (string | number | null)[] = [], persist = true): void {
    this.getDb().run(sql, params);
    if (persist) {
      this.scheduleSave();
    }
  }

  transaction(fn: () => void): void {
    this.getDb().run("BEGIN TRANSACTION");
    try {
      fn();
      this.getDb().run("COMMIT");
    } catch (error) {
      this.getDb().run("ROLLBACK");
      throw error;
    }
    this.persist();
  }

  get<T>(sql: string, params: (string | number | null)[] = []): T | undefined {
    const stmt = this.getDb().prepare(sql);
    try {
      stmt.bind(params);
      if (stmt.step()) {
        return stmt.getAsObject() as T;
      }
      return undefined;
    } finally {
      stmt.free();
    }
  }

  all<T>(sql: string, params: (string | number | null)[] = []): T[] {
    const stmt = this.getDb().prepare(sql);
    const results: T[] = [];
    try {
      stmt.bind(params);
      while (stmt.step()) {
        results.push(stmt.getAsObject() as T);
      }
      return results;
    } finally {
      stmt.free();
    }
  }

  insert(sql: string, params: (string | number | null)[]): number {
    this.run(sql, params);
    const row = this.get<{ id: number }>("SELECT last_insert_rowid() AS id");
    return row?.id ?? 0;
  }

  private scheduleSave(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => this.persist(), 300);
  }

  persist(): void {
    if (!this.db) {
      return;
    }
    const data = this.db.export();
    fs.writeFileSync(this.dbPath, Buffer.from(data));
  }

  dispose(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.persist();
    this.db?.close();
    this.db = null;
  }
}
