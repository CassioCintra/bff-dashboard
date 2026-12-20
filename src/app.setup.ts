import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { requestTrail } from './common/middleware/request-trail.middleware.js';
import { AppModule } from './app.module.js';
import { AppLogger } from './common/logger/app-logger.service.js';
import type { Configuration } from './config/configuration.js';

export async function createApp(
  configuration: Configuration,
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot(configuration),
    { logger: new AppLogger(), bodyParser: false },
  );
  app.set('trust proxy', configuration.trustedProxies);
  app.use(requestTrail, helmet(), cookieParser());
  app.useBodyParser('json');
  app.enableShutdownHooks();
  return app;
}
