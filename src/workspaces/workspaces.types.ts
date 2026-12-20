import type { WorkspaceRole } from './workspace-role.js';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: string;
}

export interface UserWorkspace {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  lastAccessedAt: string | null;
}
