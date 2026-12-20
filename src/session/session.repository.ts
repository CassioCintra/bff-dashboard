import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { deriveKey } from '../common/crypto/derive-key.js';
import { SecretBox } from '../common/crypto/secret-box.js';
import type { Configuration } from '../config/configuration.js';
import { digest, newId, redisKey } from '../redis/redis-key.js';
import { RedisService } from '../redis/redis.service.js';
import type { Session, SessionUse } from './session.types.js';

export type ReleaseLock = () => Promise<void>;

const LOCK_MILLIS = 10_000;
const RELEASE_OWN_LOCK = `
  if redis.call('get', KEYS[1]) == ARGV[1] then
    return redis.call('del', KEYS[1])
  end
  return 0`;
const REGISTER_USE = `
  if redis.call('pexpire', KEYS[1], ARGV[1]) == 1 then
    redis.call('zadd', KEYS[2], ARGV[2], ARGV[3])
    redis.call('pexpire', KEYS[2], ARGV[4])
  end
  return 0`;

@Injectable()
export class SessionRepository {
  private readonly box: SecretBox;
  private readonly idleMillis: number;
  private readonly lifetimeMillis: number;

  constructor(
    private readonly redis: RedisService,
    config: ConfigService<Configuration, true>,
  ) {
    const { secret, idleMillis, lifetimeMillis } = config.get('session', {
      infer: true,
    });
    this.box = new SecretBox(deriveKey(secret, 'session'));
    this.idleMillis = idleMillis;
    this.lifetimeMillis = lifetimeMillis;
  }

  async create(session: Session): Promise<string> {
    const secret = newId();
    const id = digest(secret);
    const index = this.indexKey(session.user.id);
    await this.redis.commands.set(
      this.key(id),
      this.box.seal(session, this.key(id)),
      'PX',
      this.lifetime(session),
    );
    await this.redis.commands.zadd(index, Date.now(), id);
    await this.redis.commands.pexpire(index, this.lifetimeMillis);
    return secret;
  }

  async find(id: string): Promise<Session | null> {
    return this.read(await this.redis.commands.get(this.key(id)), id);
  }

  async replace(id: string, session: Session): Promise<boolean> {
    const answer = await this.redis.commands.set(
      this.key(id),
      this.box.seal(session, this.key(id)),
      'PX',
      this.lifetime(session),
      'XX',
    );
    return answer === 'OK';
  }

  async registerUse(id: string, session: Session): Promise<void> {
    await this.redis.commands.eval(
      REGISTER_USE,
      2,
      this.key(id),
      this.indexKey(session.user.id),
      this.lifetime(session),
      Date.now(),
      id,
      this.lifetimeMillis,
    );
  }

  async take(id: string): Promise<Session | null> {
    const session = this.read(
      await this.redis.commands.getdel(this.key(id)),
      id,
    );
    if (session) {
      await this.redis.commands.zrem(this.indexKey(session.user.id), id);
    }
    return session;
  }

  async findByUser(userId: string): Promise<SessionUse[]> {
    const index = this.indexKey(userId);
    const entries = await this.redis.commands.zrange(
      index,
      0,
      -1,
      'REV',
      'WITHSCORES',
    );
    const uses: SessionUse[] = [];
    const ended: string[] = [];
    for (let position = 0; position < entries.length; position += 2) {
      const id = entries[position]!;
      const session = await this.find(id);
      if (session?.user.id === userId) {
        uses.push({ id, session, lastUsedAt: Number(entries[position + 1]) });
      } else {
        ended.push(id);
      }
    }
    if (ended.length) await this.redis.commands.zrem(index, ...ended);
    return uses;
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

  private key(id: string): string {
    return `bff:session:${id}`;
  }

  private indexKey(userId: string): string {
    return redisKey('user-sessions', userId);
  }

  private read(value: string | null, id: string): Session | null {
    const session = value ? this.box.open<Session>(value, this.key(id)) : null;
    return session && session.expiresAt > Date.now() ? session : null;
  }

  private lifetime(session: Session): number {
    const remaining = session.expiresAt - Date.now();
    return Math.max(1, Math.min(this.idleMillis, remaining));
  }
}
