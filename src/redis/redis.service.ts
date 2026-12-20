import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import type { Configuration } from '../config/configuration.js';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  readonly commands: Redis;

  constructor(config: ConfigService<Configuration, true>) {
    this.commands = new Redis(config.get('redisUrl', { infer: true }), {
      maxRetriesPerRequest: 1,
      commandTimeout: 2_000,
    });
    this.commands.on('error', (error: Error) =>
      this.logger.error(`Redis connection failed [reason=${error.message}]`),
    );
  }

  async isAvailable(): Promise<boolean> {
    try {
      return (await this.commands.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  onModuleDestroy(): void {
    this.commands.disconnect();
  }
}
