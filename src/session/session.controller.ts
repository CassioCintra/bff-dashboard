import { Controller, Get, Header, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { CsrfService } from '../csrf/csrf.service.js';
import { CurrentSession } from './session.decorators.js';
import type { Session, User } from './session.types.js';

@Controller('api/session')
export class SessionController {
  constructor(private readonly csrf: CsrfService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  current(
    @CurrentSession() session: Session,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): { user: User; csrfToken: string } {
    return {
      user: session.user,
      csrfToken: this.csrf.issue(request, response),
    };
  }
}
