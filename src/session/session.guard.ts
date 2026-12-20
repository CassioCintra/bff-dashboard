import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { CookiesService } from '../cookies/cookies.service.js';
import { IS_PUBLIC, type AuthenticatedRequest } from './session.decorators.js';
import { SessionService } from './session.service.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly cookies: CookiesService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets))
      return true;

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const id = this.cookies.sessionId(request);
    const session = id ? await this.sessions.authenticate(id) : null;
    if (!session) {
      if (id) this.cookies.clearSession(http.getResponse<Response>());
      throw new UnauthorizedException('The session is missing or has ended.');
    }
    request.session = session;
    return true;
  }
}
