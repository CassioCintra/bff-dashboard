import type { INestApplication } from '@nestjs/common';
import {
  RedisContainer,
  type StartedRedisContainer,
} from '@testcontainers/redis';
import { Redis } from 'ioredis';
import { createApp } from '../../src/app.setup.js';
import { loadConfiguration } from '../../src/config/configuration.js';
import { AuthorizationServer, CLIENT_SECRET } from './authorization-server.js';
import { Browser } from './browser.js';

export class Stack {
  private constructor(
    readonly application: INestApplication,
    readonly authorizationServer: AuthorizationServer,
    readonly redis: Redis,
    private readonly container: StartedRedisContainer,
  ) {}

  static async start(variables: Record<string, string> = {}): Promise<Stack> {
    const container = await new RedisContainer('redis:7-alpine').start();
    const authorizationServer = new AuthorizationServer();
    const address = await authorizationServer.start();
    const application = await createApp(
      loadConfiguration({
        GATEWAY_URL: address,
        AUTH_CLIENT_SECRET: CLIENT_SECRET,
        REDIS_URL: container.getConnectionUrl(),
        SESSION_SECRET: Buffer.alloc(32, 7).toString('base64'),
        ...variables,
      }),
    );
    await application.listen(0);
    const redis = new Redis(container.getConnectionUrl());
    return new Stack(application, authorizationServer, redis, container);
  }

  browser(): Browser {
    return new Browser(this.application);
  }

  async stop(): Promise<void> {
    this.redis.disconnect();
    await this.application.close();
    this.authorizationServer.stop();
    await this.container.stop();
  }
}
