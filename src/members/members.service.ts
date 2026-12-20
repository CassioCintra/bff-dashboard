import { Injectable } from '@nestjs/common';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { ChangeRoleDto } from './dto/change-role.dto.js';
import type { Member } from './members.types.js';

@Injectable()
export class MembersService {
  constructor(private readonly gateway: WorkspaceGatewayService) {}

  list(session: Session, workspaceId: string): Promise<Member[]> {
    return this.gateway.request<Member[]>(session, workspaceId, {
      method: 'GET',
      path: ['workspaces', workspaceId, 'members'],
    });
  }

  changeRole(
    session: Session,
    workspaceId: string,
    userId: string,
    body: ChangeRoleDto,
  ): Promise<void> {
    return this.gateway.request(session, workspaceId, {
      method: 'PATCH',
      path: ['workspaces', workspaceId, 'members', userId, 'role'],
      body,
    });
  }

  remove(session: Session, workspaceId: string, userId: string): Promise<void> {
    return this.gateway.request(session, workspaceId, {
      method: 'DELETE',
      path: ['workspaces', workspaceId, 'members', userId],
    });
  }
}
