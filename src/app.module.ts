import {
  BadRequestException,
  type DynamicModule,
  Module,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import type { Configuration } from './config/configuration.js';
import { CookiesModule } from './cookies/cookies.module.js';
import { CsrfGuard } from './csrf/csrf.guard.js';
import { CsrfModule } from './csrf/csrf.module.js';
import { HealthModule } from './health/health.module.js';
import { SessionGuard } from './session/session.guard.js';
import { SessionModule } from './session/session.module.js';

@Module({
  imports: [AuthModule, CookiesModule, CsrfModule, HealthModule, SessionModule],
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    {
      provide: APP_PIPE,
      useValue: new StandardSchemaValidationPipe({
        exceptionFactory: () =>
          new BadRequestException(
            'The request body or parameters are invalid.',
          ),
      }),
    },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
})
export class AppModule {
  static forRoot(configuration: Configuration): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => configuration],
        }),
      ],
    };
  }
}
