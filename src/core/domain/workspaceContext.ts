import { Client, Project } from "../../types";

export interface WorkspaceContext {
  workspacePath: string;
  client: Client;
  project: Project | null;
}
