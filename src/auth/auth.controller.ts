import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { CookiesService } from '../cookies/cookies.service.js';
import { SkipCsrf } from '../csrf/skip-csrf.decorator.js';
import { Public } from '../session/session.decorators.js';
import { SessionService } from '../session/session.service.js';
import type { User } from '../session/session.types.js';
import { AuthService, type RegisteredUser } from './auth.service.js';
import { type RegisterDto, registerSchema } from './dto/register.dto.js';
import { type LoginDto, loginSchema } from './dto/login.dto.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly cookies: CookiesService,
  ) {}

  @Post('register')
  @SkipCsrf()
  register(
    @Body({ schema: registerSchema }) body: RegisterDto,
  ): Promise<RegisteredUser> {
    return this.auth.register(body);
  }

  @Post('login')
  @SkipCsrf()
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) credentials: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: User }> {
    const { sessionId, user } = await this.auth.login(
      credentials,
      this.cookies.sessionId(request),
      request.get('User-Agent'),
    );
    this.cookies.writeSession(response, sessionId);
    return { user };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const id = this.cookies.sessionId(request);
    if (id) await this.sessions.close(id);
    this.cookies.clearSession(response);
  }
}
