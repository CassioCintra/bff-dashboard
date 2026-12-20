import { Injectable } from '@nestjs/common';
import { GatewayService } from '../gateway/gateway.service.js';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { CreateWorkspaceDto } from './dto/create-workspace.dto.js';
import type { UserWorkspace, Workspace } from './workspaces.types.js';

@Injectable()
export class WorkspacesService {
  constructor(
    private readonly gateway: GatewayService,
    private readonly workspaceGateway: WorkspaceGatewayService,
  ) {}

  list({ tokens }: Session): Promise<UserWorkspace[]> {
    return this.gateway.request<UserWorkspace[]>(
      { method: 'GET', path: ['me', 'workspaces'] },
      tokens.accessToken,
    );
  }

  create({ tokens }: Session, body: CreateWorkspaceDto): Promise<Workspace> {
    return this.gateway.request<Workspace>(
      { method: 'POST', path: ['workspaces'], body },
      tokens.accessToken,
    );
  }

  registerAccess(session: Session, workspaceId: string): Promise<void> {
    return this.workspaceGateway.request(session, workspaceId, {
      method: 'POST',
      path: ['workspaces', workspaceId, 'access'],
    });
  }
}
