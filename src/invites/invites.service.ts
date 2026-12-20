import { Injectable } from '@nestjs/common';
import { GatewayService } from '../gateway/gateway.service.js';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { CreateInviteDto } from './dto/create-invite.dto.js';
import type { Invite, ReceivedInvite } from './invites.types.js';

@Injectable()
export class InvitesService {
  constructor(
    private readonly workspaceGateway: WorkspaceGatewayService,
    private readonly gateway: GatewayService,
  ) {}

  list(session: Session, workspaceId: string): Promise<Invite[]> {
    return this.workspaceGateway.request<Invite[]>(session, workspaceId, {
      method: 'GET',
      path: ['workspaces', workspaceId, 'invites'],
    });
  }

  create(
    session: Session,
    workspaceId: string,
    body: CreateInviteDto,
  ): Promise<Invite> {
    return this.workspaceGateway.request<Invite>(session, workspaceId, {
      method: 'POST',
      path: ['workspaces', workspaceId, 'invites'],
      body,
    });
  }

  resend(
    session: Session,
    workspaceId: string,
    inviteId: string,
  ): Promise<Invite> {
    return this.workspaceGateway.request<Invite>(session, workspaceId, {
      method: 'POST',
      path: ['workspaces', workspaceId, 'invites', inviteId, 'resend'],
    });
  }

  revoke(
    session: Session,
    workspaceId: string,
    inviteId: string,
  ): Promise<void> {
    return this.workspaceGateway.request(session, workspaceId, {
      method: 'DELETE',
      path: ['workspaces', workspaceId, 'invites', inviteId],
    });
  }

  findReceived(token: string): Promise<ReceivedInvite> {
    return this.gateway.request<ReceivedInvite>({
      method: 'GET',
      path: ['invites', token, 'info'],
    });
  }

  accept(session: Session, token: string): Promise<void> {
    return this.gateway.request(
      { method: 'POST', path: ['invites', 'accept'], body: { token } },
      session.tokens.accessToken,
    );
  }
}
