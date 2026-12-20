import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { AppLogger } from './common/logger/app-logger.service.js';
import { noStore } from './common/middleware/no-store.middleware.js';
import { requestTrail } from './common/middleware/request-trail.middleware.js';
import type { Configuration } from './config/configuration.js';

export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new AppLogger(),
    bodyParser: false,
  });
  const config = app.get<ConfigService<Configuration, true>>(ConfigService);
  app.set('trust proxy', config.get('trustedProxies', { infer: true }));
  app.use(requestTrail, helmet(), noStore, cookieParser());
  app.useBodyParser('json');
  app.enableShutdownHooks();
  return app;
}
