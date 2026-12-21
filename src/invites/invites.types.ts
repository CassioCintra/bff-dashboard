import type { WorkspaceRole } from '../workspaces/workspace-role.js';

export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';

export interface Invite {
  id: string;
  email: string;
  role: WorkspaceRole;
  status: InviteStatus;
  expiresAt: string;
  createdAt: string;
  invitedBy: string | null;
}

export interface AcceptedInvite {
  workspaceId: string;
}

export interface ReceivedInvite {
  email: string;
  workspaceName: string;
  role: WorkspaceRole;
  expiresAt: string;
  status: InviteStatus;
  invitedBy: string | null;
}
