import { Module } from '@nestjs/common';
import { CookiesModule } from '../cookies/cookies.module.js';
import { GatewayModule } from '../gateway/gateway.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { SessionModule } from '../session/session.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LoginAttemptsService } from './login-attempts.service.js';

@Module({
  imports: [
    GatewayModule,
    CookiesModule,
    IdentityModule,
    RedisModule,
    SessionModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, LoginAttemptsService],
})
export class AuthModule {}
