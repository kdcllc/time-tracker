import { IClientRepository, ClientInput } from "../../core/ports";
import { DatabaseService } from "../database";
import { Client } from "../../types";

export type { ClientInput };

interface ClientRow {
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

function mapRow(row: ClientRow): Client {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    customerId: row.customer_id,
    email: row.email,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2,
    cityStateZip: row.city_state_zip,
    phone: row.phone,
    defaultRateCents: row.default_rate_cents,
    isActive: row.is_active,
  };
}

export class ClientRepository implements IClientRepository {
  constructor(private readonly db: DatabaseService) {}

  listActive(): Client[] {
    return this.db
      .all<ClientRow>("SELECT * FROM clients WHERE is_active = 1 ORDER BY name")
      .map(mapRow);
  }

  listAll(): Client[] {
    return this.db.all<ClientRow>("SELECT * FROM clients ORDER BY name").map(mapRow);
  }

  getById(id: number): Client | undefined {
    const row = this.db.get<ClientRow>("SELECT * FROM clients WHERE id = ?", [id]);
    return row ? mapRow(row) : undefined;
  }

  getBySlug(slug: string): Client | undefined {
    const row = this.db.get<ClientRow>("SELECT * FROM clients WHERE slug = ?", [slug]);
    return row ? mapRow(row) : undefined;
  }

  create(input: ClientInput): Client {
    const id = this.db.insert(
      `INSERT INTO clients (slug, name, customer_id, email, address_line1, address_line2, city_state_zip, phone, default_rate_cents)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.slug,
        input.name,
        input.customerId,
        input.email,
        input.addressLine1,
        input.addressLine2,
        input.cityStateZip,
        input.phone,
        input.defaultRateCents,
      ]
    );
    return this.getById(id)!;
  }

  update(id: number, input: ClientInput): void {
    this.db.run(
      `UPDATE clients SET slug = ?, name = ?, customer_id = ?, email = ?,
       address_line1 = ?, address_line2 = ?, city_state_zip = ?, phone = ?, default_rate_cents = ?
       WHERE id = ?`,
      [
        input.slug,
        input.name,
        input.customerId,
        input.email,
        input.addressLine1,
        input.addressLine2,
        input.cityStateZip,
        input.phone,
        input.defaultRateCents,
        id,
      ]
    );
  }
}
