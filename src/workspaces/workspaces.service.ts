import { Injectable, Logger } from '@nestjs/common';
import { GatewayService } from '../gateway/gateway.service.js';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { CreateWorkspaceDto } from './dto/create-workspace.dto.js';
import type { UserWorkspace, Workspace } from './workspaces.types.js';

@Injectable()
export class WorkspacesService {
  private readonly logger = new Logger(WorkspacesService.name);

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

  create(
    { tokens, user }: Session,
    body: CreateWorkspaceDto,
  ): Promise<Workspace> {
    this.logger.log(
      `Creating workspace [slug=${body.slug}, userId=${user.id}]`,
    );
    return this.gateway.request<Workspace>(
      { method: 'POST', path: ['workspaces'], body },
      tokens.accessToken,
    );
  }

  registerAccess(session: Session, workspaceId: string): Promise<void> {
    this.logger.log(
      `Entering workspace [workspaceId=${workspaceId}, userId=${session.user.id}]`,
    );
    return this.workspaceGateway.request(session, workspaceId, {
      method: 'POST',
      path: ['workspaces', workspaceId, 'access'],
    });
  }
}
