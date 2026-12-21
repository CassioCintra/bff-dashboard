import type { WorkspaceRole } from '../workspaces/workspace-role.js';

export interface Member {
  userId: string;
  email: string;
  name: string;
  role: WorkspaceRole;
  joinedAt: string;
  lastAccessedAt: string | null;
}
