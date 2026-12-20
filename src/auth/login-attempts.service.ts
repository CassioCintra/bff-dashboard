import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TooManyLoginAttemptsException } from '../common/exceptions/identity.exceptions.js';
import type { Configuration } from '../config/configuration.js';
import { redisKey } from '../redis/redis-key.js';
import { RedisService } from '../redis/redis.service.js';

const RESERVE = `
  local attempts = redis.call('incr', KEYS[1])
  if attempts <= tonumber(ARGV[1]) then
    redis.call('pexpire', KEYS[1], ARGV[2])
    return 0
  end
  return redis.call('pttl', KEYS[1])`;
const REFUND = `
  if redis.call('exists', KEYS[1]) == 1 then
    redis.call('decr', KEYS[1])
  end
  return 0`;

@Injectable()
export class LoginAttemptsService {
  private readonly logger = new Logger(LoginAttemptsService.name);

  constructor(
    private readonly redis: RedisService,
    private readonly config: ConfigService<Configuration, true>,
  ) {}

  async reserve(username: string): Promise<void> {
    const { maximumFailures, blockMillis } = this.config.get('login', {
      infer: true,
    });
    const remaining = (await this.redis.commands.eval(
      RESERVE,
      1,
      this.key(username),
      maximumFailures,
      blockMillis,
    )) as number;
    if (remaining <= 0) return;
    const seconds = Math.ceil(remaining / 1000);
    this.logger.warn(`Login blocked [retryAfterSeconds=${seconds}]`);
    throw new TooManyLoginAttemptsException(seconds);
  }

  async refund(username: string): Promise<void> {
    await this.redis.commands.eval(REFUND, 1, this.key(username));
  }

  async clear(username: string): Promise<void> {
    await this.redis.commands.del(this.key(username));
  }

  private key(username: string): string {
    return redisKey('login-attempts', username.toLowerCase());
  }
}
