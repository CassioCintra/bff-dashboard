import { Injectable, Logger } from '@nestjs/common';
import { GatewayService } from '../gateway/gateway.service.js';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { CreateInviteDto } from './dto/create-invite.dto.js';
import type {
  AcceptedInvite,
  Invite,
  ReceivedInvite,
} from './invites.types.js';

@Injectable()
export class InvitesService {
  private readonly logger = new Logger(InvitesService.name);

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
    this.logger.log(
      `Creating invite [workspaceId=${workspaceId}, role=${body.role}, userId=${session.user.id}]`,
    );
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
    this.logger.log(
      `Resending invite [workspaceId=${workspaceId}, inviteId=${inviteId}, userId=${session.user.id}]`,
    );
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
    this.logger.log(
      `Revoking invite [workspaceId=${workspaceId}, inviteId=${inviteId}, userId=${session.user.id}]`,
    );
    return this.workspaceGateway.request(session, workspaceId, {
      method: 'DELETE',
      path: ['workspaces', workspaceId, 'invites', inviteId],
    });
  }

  findReceived(token: string): Promise<ReceivedInvite> {
    return this.gateway.request<ReceivedInvite>({
      method: 'POST',
      path: ['invites', 'info'],
      body: { token },
    });
  }

  accept(session: Session, token: string): Promise<AcceptedInvite> {
    this.logger.log(`Accepting invite [userId=${session.user.id}]`);
    return this.gateway.request<AcceptedInvite>(
      { method: 'POST', path: ['invites', 'accept'], body: { token } },
      session.tokens.accessToken,
    );
  }
}
