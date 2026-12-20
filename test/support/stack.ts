import type { INestApplication } from '@nestjs/common';
import {
  RedisContainer,
  type StartedRedisContainer,
} from '@testcontainers/redis';
import { Redis } from 'ioredis';
import { createApp } from '../../src/app.setup.js';
import { Gateway, CLIENT_SECRET } from './gateway.js';
import { Browser } from './browser.js';
import { variables } from './variables.js';

export class Stack {
  private constructor(
    readonly application: INestApplication,
    readonly gateway: Gateway,
    readonly redis: Redis,
    private readonly container: StartedRedisContainer,
  ) {}

  static async start(changes: Record<string, string> = {}): Promise<Stack> {
    const container = await new RedisContainer('redis:7-alpine').start();
    const gateway = new Gateway();
    const address = await gateway.start();
    Object.assign(process.env, variables, {
      GATEWAY_URL: address,
      AUTH_CLIENT_SECRET: CLIENT_SECRET,
      REDIS_URL: container.getConnectionUrl(),
      ...changes,
    });
    const application = await createApp();
    await application.listen(0);
    const redis = new Redis(container.getConnectionUrl());
    return new Stack(application, gateway, redis, container);
  }

  browser(username?: string): Browser {
    return new Browser(this.application, username);
  }

  async stop(): Promise<void> {
    this.redis.disconnect();
    await this.application.close();
    this.gateway.stop();
    await this.container.stop();
  }
}
