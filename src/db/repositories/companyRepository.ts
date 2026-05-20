import { ICompanyRepository } from "../../core/ports";
import { DatabaseService } from "../database";
import { CompanySettings } from "../../types";

interface CompanyRow {
  id: number;
  name: string;
  address_line1: string;
  address_line2: string;
  email: string;
  payment_instructions: string;
}

function mapRow(row: CompanyRow): CompanySettings {
  return {
    id: row.id,
    name: row.name,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2,
    email: row.email,
    paymentInstructions: row.payment_instructions,
  };
}

export class CompanyRepository implements ICompanyRepository {
  constructor(private readonly db: DatabaseService) {}

  get(): CompanySettings {
    const row = this.db.get<CompanyRow>("SELECT * FROM company_settings WHERE id = 1");
    if (!row) {
      throw new Error("Company settings not found");
    }
    return mapRow(row);
  }

  syncFromConfig(
    name: string,
    addressLine1: string,
    addressLine2: string,
    email: string,
    paymentInstructions: string
  ): void {
    this.db.run(
      `UPDATE company_settings SET name = ?, address_line1 = ?, address_line2 = ?, email = ?, payment_instructions = ? WHERE id = 1`,
      [name, addressLine1, addressLine2, email, paymentInstructions]
    );
  }
}
