import { setTimeout as delay } from 'node:timers/promises';
import { Injectable, Logger } from '@nestjs/common';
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
import { SessionRepository } from './session.repository.js';
import { needsRenewal, type Session } from './session.types.js';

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

  async open(identity: Identity): Promise<string> {
    const { lifetimeMillis } = this.config.get('session', { infer: true });
    const id = await this.sessions.create({
      ...identity,
      expiresAt: Date.now() + lifetimeMillis,
    });
    this.logger.log(`Session opened [userId=${identity.user.id}]`);
    return id;
  }

  async authenticate(id: string): Promise<Session | null> {
    const stored = await this.sessions.find(id);
    if (!stored) return null;
    const session = needsRenewal(stored) ? await this.renew(id) : stored;
    if (session) await this.sessions.extend(id, session);
    return session;
  }

  async close(id: string): Promise<void> {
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
