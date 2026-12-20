import { setTimeout as delay } from 'node:timers/promises';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IdentityUnavailableException,
  RenewalRejectedException,
} from '../common/exceptions/identity.exceptions.js';
import type { Configuration } from '../config/configuration.js';
import {
  IdentityService,
  type Identity,
} from '../identity/identity.service.js';
import { digest } from '../redis/redis-key.js';
import { describeOrigin } from './session-origin.js';
import { SessionRepository } from './session.repository.js';
import {
  type ActiveSession,
  needsRenewal,
  type Session,
  type SessionSummary,
} from './session.types.js';

const RENEWAL_WAIT_MILLIS = 8_000;
const RENEWAL_POLL_MILLIS = 50;

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(
    private readonly sessions: SessionRepository,
    private readonly identity: IdentityService,
    private readonly config: ConfigService<Configuration, true>,
  ) {}

  async open(identity: Identity, userAgent = ''): Promise<string> {
    const { lifetimeMillis } = this.config.get('session', { infer: true });
    const id = await this.sessions.create({
      ...identity,
      expiresAt: Date.now() + lifetimeMillis,
      origin: describeOrigin(userAgent),
    });
    this.logger.log(`Session opened [userId=${identity.user.id}]`);
    return id;
  }

  async authenticate(secret: string): Promise<ActiveSession | null> {
    const id = digest(secret);
    const stored = await this.sessions.find(id);
    if (!stored) return null;
    const session = needsRenewal(stored) ? await this.renew(id) : stored;
    if (!session) return null;
    await this.sessions.registerUse(id, session);
    return { ...session, id };
  }

  async list(current: ActiveSession): Promise<SessionSummary[]> {
    const uses = await this.sessions.findByUser(current.user.id);
    return uses
      .map(({ id, session: { origin }, lastUsedAt }) => ({
        id,
        current: id === current.id,
        browser: origin?.browser ?? null,
        system: origin?.system ?? null,
        address: origin?.address ?? null,
        openedAt: origin ? new Date(origin.openedAt).toISOString() : null,
        lastUsedAt: new Date(lastUsedAt).toISOString(),
      }))
      .sort((one, other) => Number(other.current) - Number(one.current));
  }

  async closeOwn(current: ActiveSession, id: string): Promise<void> {
    const owned = await this.sessions.findByUser(current.user.id);
    if (!owned.some((use) => use.id === id)) {
      throw new NotFoundException('The session was not found.');
    }
    await this.end(id);
  }

  async closeOthers(current: ActiveSession): Promise<void> {
    const uses = await this.sessions.findByUser(current.user.id);
    const others = uses.filter(({ id }) => id !== current.id);
    await Promise.all(others.map(({ id }) => this.end(id)));
  }

  async close(secret: string): Promise<void> {
    await this.end(digest(secret));
  }

  private async end(id: string): Promise<void> {
    const session = await this.sessions.take(id);
    if (!session) return;
    await this.revoke(session);
    this.logger.log(`Session closed [userId=${session.user.id}]`);
  }

  private async renew(id: string): Promise<Session | null> {
    const deadline = Date.now() + RENEWAL_WAIT_MILLIS;
    while (Date.now() < deadline) {
      const release = await this.sessions.lockRenewal(id);
      if (release) {
        try {
          return await this.renewLocked(id);
        } finally {
          await release();
        }
      }
      await delay(RENEWAL_POLL_MILLIS);
      const session = await this.sessions.find(id);
      if (!session || !needsRenewal(session)) return session;
    }
    this.logger.error(
      'Timed out waiting for another request to renew the session',
    );
    throw new IdentityUnavailableException();
  }

  private async renewLocked(id: string): Promise<Session | null> {
    const session = await this.sessions.find(id);
    if (!session || !needsRenewal(session)) return session;
    try {
      const tokens = await this.identity.renew(session.tokens);
      const renewed = { ...session, tokens };
      if (await this.sessions.replace(id, renewed)) {
        this.logger.log(`Session renewed [userId=${session.user.id}]`);
        return renewed;
      }
      this.logger.log(
        `Session closed during renewal [userId=${session.user.id}]`,
      );
      await this.revoke(renewed);
      return null;
    } catch (error) {
      if (!(error instanceof RenewalRejectedException)) throw error;
      await this.sessions.take(id);
      this.logger.warn(
        `Session ended, renewal rejected [userId=${session.user.id}]`,
      );
      return null;
    }
  }

  private async revoke(session: Session): Promise<void> {
    try {
      await this.identity.revoke(session.tokens);
    } catch (error) {
      this.logger.warn(
        `Refresh token not revoked [userId=${session.user.id}, reason=${(error as Error).message}]`,
      );
    }
  }
}
