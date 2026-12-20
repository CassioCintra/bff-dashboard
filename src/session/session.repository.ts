import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { deriveKey } from '../common/crypto/derive-key.js';
import { SecretBox } from '../common/crypto/secret-box.js';
import type { Configuration } from '../config/configuration.js';
import { newId, redisKey } from '../redis/redis-key.js';
import { RedisService } from '../redis/redis.service.js';
import type { Session } from './session.types.js';

export type ReleaseLock = () => Promise<void>;

const LOCK_MILLIS = 10_000;
const RELEASE_OWN_LOCK = `
  if redis.call('get', KEYS[1]) == ARGV[1] then
    return redis.call('del', KEYS[1])
  end
  return 0`;

@Injectable()
export class SessionRepository {
  private readonly box: SecretBox;
  private readonly idleMillis: number;

  constructor(
    private readonly redis: RedisService,
    config: ConfigService<Configuration, true>,
  ) {
    const { secret, idleMillis } = config.get('session', { infer: true });
    this.box = new SecretBox(deriveKey(secret, 'session'));
    this.idleMillis = idleMillis;
  }

  async create(session: Session): Promise<string> {
    const id = newId();
    const key = redisKey('session', id);
    const value = this.box.seal(session, key);
    await this.redis.commands.set(key, value, 'PX', this.lifetime(session));
    return id;
  }

  async find(id: string): Promise<Session | null> {
    const key = redisKey('session', id);
    return this.read(await this.redis.commands.get(key), key);
  }

  async replace(id: string, session: Session): Promise<boolean> {
    const key = redisKey('session', id);
    const value = this.box.seal(session, key);
    const answer = await this.redis.commands.set(
      key,
      value,
      'PX',
      this.lifetime(session),
      'XX',
    );
    return answer === 'OK';
  }

  async extend(id: string, session: Session): Promise<void> {
    const key = redisKey('session', id);
    await this.redis.commands.pexpire(key, this.lifetime(session));
  }

  async take(id: string): Promise<Session | null> {
    const key = redisKey('session', id);
    return this.read(await this.redis.commands.getdel(key), key);
  }

  async lockRenewal(id: string): Promise<ReleaseLock | null> {
    const key = redisKey('renewal', id);
    const owner = newId();
    const answer = await this.redis.commands.set(
      key,
      owner,
      'PX',
      LOCK_MILLIS,
      'NX',
    );
    if (answer !== 'OK') return null;
    return async () => {
      await this.redis.commands.eval(RELEASE_OWN_LOCK, 1, key, owner);
    };
  }

  private read(value: string | null, key: string): Session | null {
    const session = value ? this.box.open<Session>(value, key) : null;
    return session && session.expiresAt > Date.now() ? session : null;
  }

  private lifetime(session: Session): number {
    const remaining = session.expiresAt - Date.now();
    return Math.max(1, Math.min(this.idleMillis, remaining));
  }
}
