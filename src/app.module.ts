import {
  BadRequestException,
  Module,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ApplicationsModule } from './applications/applications.module.js';
import { AuditModule } from './audit/audit.module.js';
import { FlagsModule } from './flags/flags.module.js';
import { InvitesModule } from './invites/invites.module.js';
import { MembersModule } from './members/members.module.js';
import { WorkspacesModule } from './workspaces/workspaces.module.js';
import { AuthModule } from './auth/auth.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { configuration } from './config/configuration.js';
import { CookiesModule } from './cookies/cookies.module.js';
import { CsrfGuard } from './csrf/csrf.guard.js';
import { CsrfModule } from './csrf/csrf.module.js';
import { HealthModule } from './health/health.module.js';
import { MetricsModule } from './metrics/metrics.module.js';
import { TracingModule } from './tracing/tracing.module.js';
import { SessionGuard } from './session/session.guard.js';
import { SessionModule } from './session/session.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      load: [configuration],
    }),
    ApplicationsModule,
    AuditModule,
    FlagsModule,
    InvitesModule,
    MembersModule,
    WorkspacesModule,
    AuthModule,
    CookiesModule,
    CsrfModule,
    HealthModule,
    MetricsModule,
    TracingModule,
    SessionModule,
  ],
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
export class AppModule {}
