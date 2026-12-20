import { Injectable } from '@nestjs/common';
import type { Session } from '../session/session.types.js';
import { type GatewayRequest, GatewayService } from './gateway.service.js';
import { WorkspaceTokenService } from './workspace-token.service.js';

@Injectable()
export class WorkspaceGatewayService {
  constructor(
    private readonly gateway: GatewayService,
    private readonly tokens: WorkspaceTokenService,
  ) {}

  async request<T = void>(
    session: Session,
    workspaceId: string,
    request: GatewayRequest,
  ): Promise<T> {
    const token = await this.tokens.tokenFor(session, workspaceId);
    return this.gateway.request<T>(request, token);
  }
}
