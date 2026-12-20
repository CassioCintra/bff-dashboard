import { Controller, Delete, Get, HttpCode, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CookiesService } from '../cookies/cookies.service.js';
import { CurrentSession } from './session.decorators.js';
import { SessionService } from './session.service.js';
import type { ActiveSession, SessionSummary } from './session.types.js';

@Controller('api/sessions')
export class UserSessionsController {
  constructor(
    private readonly sessions: SessionService,
    private readonly cookies: CookiesService,
  ) {}

  @Get()
  list(@CurrentSession() session: ActiveSession): Promise<SessionSummary[]> {
    return this.sessions.list(session);
  }

  @Delete('others')
  @HttpCode(204)
  closeOthers(@CurrentSession() session: ActiveSession): Promise<void> {
    return this.sessions.closeOthers(session);
  }

  @Delete(':sessionId')
  @HttpCode(204)
  async close(
    @CurrentSession() session: ActiveSession,
    @Param('sessionId') sessionId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.closeOwn(session, sessionId);
    if (sessionId === session.id) this.cookies.clearSession(response);
  }
}
