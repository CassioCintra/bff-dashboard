import { Injectable, Logger } from '@nestjs/common';
import { InvalidCredentialsException } from '../common/exceptions/identity.exceptions.js';
import { GatewayService } from '../gateway/gateway.service.js';
import {
  IdentityService,
  type Identity,
} from '../identity/identity.service.js';
import { SessionService } from '../session/session.service.js';
import type { User } from '../session/session.types.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import { LoginAttemptsService } from './login-attempts.service.js';

export interface RegisteredUser {
  username: string;
  email: string;
}

export interface CompletedLogin {
  sessionId: string;
  user: User;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly gateway: GatewayService,
    private readonly identity: IdentityService,
    private readonly attempts: LoginAttemptsService,
    private readonly sessions: SessionService,
  ) {}

  register(body: RegisterDto): Promise<RegisteredUser> {
    return this.gateway.request<RegisteredUser>({
      method: 'POST',
      path: ['auth', 'register'],
      body,
    });
  }

  async login(
    credentials: LoginDto,
    previousSessionId: string | undefined,
    userAgent: string | undefined,
  ): Promise<CompletedLogin> {
    await this.attempts.reserve(credentials.username);
    const identity = await this.identify(credentials);
    await this.attempts.clear(credentials.username);
    if (previousSessionId) await this.sessions.close(previousSessionId);
    const sessionId = await this.sessions.open(identity, userAgent);
    return { sessionId, user: identity.user };
  }

  private async identify(credentials: LoginDto): Promise<Identity> {
    try {
      return await this.identity.login(
        credentials.username,
        credentials.password,
      );
    } catch (error) {
      if (error instanceof InvalidCredentialsException) {
        this.logger.warn('Login refused');
      } else {
        await this.attempts.refund(credentials.username);
      }
      throw error;
    }
  }
}
