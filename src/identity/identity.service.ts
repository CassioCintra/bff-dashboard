import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as oidc from 'openid-client';
import { z } from 'zod';
import {
  CORRELATOR_HEADER,
  FORWARDED_CLIENT_HEADER,
  requestContext,
} from '../common/context/request-context.js';
import {
  IdentityUnavailableException,
  InvalidCredentialsException,
  RenewalRejectedException,
  TooManyLoginAttemptsException,
} from '../common/exceptions/identity.exceptions.js';
import type { Configuration } from '../config/configuration.js';
import type { Tokens, User } from '../session/session.types.js';

export interface Identity {
  user: User;
  tokens: Tokens;
}

const TIMEOUT_SECONDS = 5;
const PASSWORD_GRANT = 'urn:switchboard:params:oauth:grant-type:password';

const accessTokenClaims = z.object({
  sub: z.string().min(1),
  name: z.string(),
  email: z.string(),
});

type TokenResponse = oidc.TokenEndpointResponse &
  oidc.TokenEndpointResponseHelpers;

@Injectable()
export class IdentityService {
  private readonly logger = new Logger(IdentityService.name);
  private readonly configuration: oidc.Configuration;

  constructor(config: ConfigService<Configuration, true>) {
    const auth = config.get('auth', { infer: true });
    const gatewayUrl = config.get('gatewayUrl', { infer: true });
    this.configuration = new oidc.Configuration(
      {
        issuer: auth.issuer,
        token_endpoint: new URL('/oauth2/token', gatewayUrl).href,
        revocation_endpoint: new URL('/oauth2/revoke', gatewayUrl).href,
      },
      auth.clientId,
      undefined,
      oidc.ClientSecretBasic(auth.clientSecret),
    );
    this.configuration.timeout = TIMEOUT_SECONDS;
    this.configuration[oidc.customFetch] = (url, options) =>
      fetch(url, {
        ...options,
        headers: { ...options.headers, ...this.contextHeaders() },
      } as RequestInit);
    if (new URL(gatewayUrl).protocol === 'http:') {
      oidc.allowInsecureRequests(this.configuration);
    }
  }

  async login(username: string, password: string): Promise<Identity> {
    const response = await this.request(
      'password',
      new InvalidCredentialsException(),
      () =>
        oidc.genericGrantRequest(this.configuration, PASSWORD_GRANT, {
          username,
          password,
        }),
    );
    return {
      user: this.user(response.access_token),
      tokens: this.tokens(response),
    };
  }

  async renew(tokens: Tokens): Promise<Tokens> {
    const response = await this.request(
      'refresh_token',
      new RenewalRejectedException(),
      () => oidc.refreshTokenGrant(this.configuration, tokens.refreshToken),
    );
    return this.tokens(response);
  }

  async revoke(tokens: Tokens): Promise<void> {
    await oidc.tokenRevocation(this.configuration, tokens.refreshToken, {
      token_type_hint: 'refresh_token',
    });
    this.logger.log('Refresh token revoked');
  }

  private async request(
    grantType: string,
    rejection: Error,
    send: () => Promise<TokenResponse>,
  ): Promise<TokenResponse> {
    try {
      const response = await send();
      this.logger.log(`Tokens received [grantType=${grantType}]`);
      return response;
    } catch (error) {
      const { message, cause } = error as Error;
      const code =
        error instanceof oidc.ResponseBodyError
          ? error.error
          : ((cause as { code?: string } | undefined)?.code ?? message);
      if (code === 'invalid_grant') throw rejection;
      this.logger.error(
        `Token request failed [grantType=${grantType}, reason=${code}]`,
      );
      if (cause instanceof Response && cause.status === 429) {
        throw new TooManyLoginAttemptsException(1);
      }
      throw new IdentityUnavailableException();
    }
  }

  private tokens(response: TokenResponse): Tokens {
    const expiresIn = response.expiresIn();
    if (!response.refresh_token || expiresIn === undefined) {
      throw new IdentityUnavailableException();
    }
    return {
      accessToken: response.access_token,
      accessTokenExpiresAt: Date.now() + expiresIn * 1000,
      refreshToken: response.refresh_token,
    };
  }

  private user(accessToken: string): User {
    const payload = accessToken.split('.')[1] ?? '';
    const { sub, name, email } = accessTokenClaims.parse(
      JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    );
    return { id: sub, name, email };
  }

  private contextHeaders(): Record<string, string> {
    const context = requestContext.current();
    if (!context) return {};
    return {
      [CORRELATOR_HEADER]: context.correlator,
      [FORWARDED_CLIENT_HEADER]: context.clientAddress,
    };
  }
}
