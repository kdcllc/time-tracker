import { IProjectRepository } from "../../core/ports";
import { DatabaseService } from "../database";
import { Project } from "../../types";

interface ProjectRow {
  id: number;
  client_id: number;
  name: string;
  is_active: number;
}

function mapRow(row: ProjectRow): Project {
  return {
    id: row.id,
    clientId: row.client_id,
    name: row.name,
    isActive: row.is_active,
  };
}

export class ProjectRepository implements IProjectRepository {
  constructor(private readonly db: DatabaseService) {}

  listByClient(clientId: number): Project[] {
    return this.db
      .all<ProjectRow>(
        "SELECT * FROM projects WHERE client_id = ? AND is_active = 1 ORDER BY name",
        [clientId]
      )
      .map(mapRow);
  }

  getById(id: number): Project | undefined {
    const row = this.db.get<ProjectRow>("SELECT * FROM projects WHERE id = ?", [id]);
    return row ? mapRow(row) : undefined;
  }

  create(clientId: number, name: string): Project {
    const id = this.db.insert(
      "INSERT INTO projects (client_id, name) VALUES (?, ?)",
      [clientId, name]
    );
    return this.getById(id)!;
  }
}
