import { IWorkspaceRepository } from "../../core/ports";
import { DatabaseService } from "../database";
import { WorkspaceMapping } from "../../types";

interface MappingRow {
  id: number;
  workspace_path: string;
  client_id: number;
  project_id: number | null;
  match_type: "basename" | "fullpath";
}

function mapRow(row: MappingRow): WorkspaceMapping {
  return {
    id: row.id,
    workspacePath: row.workspace_path,
    clientId: row.client_id,
    projectId: row.project_id,
    matchType: row.match_type,
  };
}

export class WorkspaceRepository implements IWorkspaceRepository {
  constructor(private readonly db: DatabaseService) {}

  findForWorkspace(workspacePath: string): WorkspaceMapping | undefined {
    const basename = workspacePath.split(/[/\\]/).filter(Boolean).pop() ?? workspacePath;

    const full = this.db.get<MappingRow>(
      "SELECT * FROM workspace_mappings WHERE workspace_path = ? AND match_type = 'fullpath'",
      [workspacePath]
    );
    if (full) {
      return mapRow(full);
    }

    const base = this.db.get<MappingRow>(
      "SELECT * FROM workspace_mappings WHERE workspace_path = ? AND match_type = 'basename'",
      [basename]
    );
    return base ? mapRow(base) : undefined;
  }

  upsert(
    workspacePath: string,
    clientId: number,
    projectId: number | null,
    matchType: "basename" | "fullpath"
  ): void {
    const existing = this.db.get<MappingRow>(
      "SELECT id FROM workspace_mappings WHERE workspace_path = ? AND match_type = ?",
      [workspacePath, matchType]
    );
    if (existing) {
      this.db.run(
        "UPDATE workspace_mappings SET client_id = ?, project_id = ? WHERE id = ?",
        [clientId, projectId, existing.id]
      );
    } else {
      this.db.insert(
        "INSERT INTO workspace_mappings (workspace_path, client_id, project_id, match_type) VALUES (?, ?, ?, ?)",
        [workspacePath, clientId, projectId, matchType]
      );
    }
  }

  listAll(): WorkspaceMapping[] {
    return this.db.all<MappingRow>("SELECT * FROM workspace_mappings").map(mapRow);
  }
}
