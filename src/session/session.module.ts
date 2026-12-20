import { Module } from '@nestjs/common';
import { CsrfModule } from '../csrf/csrf.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { SessionController } from './session.controller.js';
import { SessionRepository } from './session.repository.js';
import { CookiesModule } from '../cookies/cookies.module.js';
import { UserSessionsController } from './user-sessions.controller.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [CookiesModule, CsrfModule, IdentityModule, RedisModule],
  controllers: [SessionController, UserSessionsController],
  providers: [SessionService, SessionRepository],
  exports: [SessionService],
})
export class SessionModule {}
