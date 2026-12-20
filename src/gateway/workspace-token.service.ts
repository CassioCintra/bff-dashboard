import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { deriveKey } from '../common/crypto/derive-key.js';
import { SecretBox } from '../common/crypto/secret-box.js';
import type { Configuration } from '../config/configuration.js';
import { IdentityService } from '../identity/identity.service.js';
import { redisKey } from '../redis/redis-key.js';
import { RedisService } from '../redis/redis.service.js';
import type { Session } from '../session/session.types.js';

const MAXIMUM_REUSE_MILLIS = 60_000;
const EXPIRATION_MARGIN_MILLIS = 30_000;

@Injectable()
export class WorkspaceTokenService {
  private readonly box: SecretBox;

  constructor(
    private readonly identity: IdentityService,
    private readonly redis: RedisService,
    config: ConfigService<Configuration, true>,
  ) {
    const { secret } = config.get('session', { infer: true });
    this.box = new SecretBox(deriveKey(secret, 'workspace-token'));
  }

  async tokenFor(session: Session, workspaceId: string): Promise<string> {
    const { accessToken } = session.tokens;
    const key = redisKey('workspace-token', `${accessToken}:${workspaceId}`);
    const stored = await this.redis.commands.get(key);
    const reused = stored && this.box.open<string>(stored, key);
    if (reused) return reused;

    const issued = await this.identity.enterWorkspace(accessToken, workspaceId);
    const reuseMillis = Math.min(
      MAXIMUM_REUSE_MILLIS,
      issued.expiresAt - Date.now() - EXPIRATION_MARGIN_MILLIS,
    );
    if (reuseMillis > 0) {
      const sealed = this.box.seal(issued.accessToken, key);
      await this.redis.commands.set(key, sealed, 'PX', reuseMillis);
    }
    return issued.accessToken;
  }
}
