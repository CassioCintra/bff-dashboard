import { randomUUID } from 'node:crypto';
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

export const CLIENT_SECRET = 'bff-secret';
export const PASSWORD = 'password-123';

const PASSWORD_GRANT = 'urn:switchboard:params:oauth:grant-type:password';

export class AuthorizationServer {
  accessTokenSeconds = 300;
  renewalDelayMillis = 0;
  renewals = 0;
  logins = 0;
  failure?: { status: number; body?: unknown };
  lastHeaders: IncomingHttpHeaders = {};
  readonly revoked: string[] = [];
  readonly issued: string[] = [];
  private readonly refreshTokens = new Map<string, string>();
  private readonly server = createServer(
    (request, response) => void this.handle(request, response),
  );

  async start(): Promise<string> {
    await new Promise<void>((resolve) =>
      this.server.listen(0, '127.0.0.1', resolve),
    );
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  stop(): void {
    this.server.closeAllConnections();
    this.server.close();
  }

  reset(): void {
    this.accessTokenSeconds = 300;
    this.renewalDelayMillis = 0;
    this.renewals = 0;
    this.logins = 0;
    this.failure = undefined;
  }

  forgetRefreshTokens(): void {
    this.refreshTokens.clear();
  }

  activeRefreshTokens(): number {
    return this.refreshTokens.size;
  }

  private async handle(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const form = new URLSearchParams(Buffer.concat(chunks).toString());
    this.lastHeaders = request.headers;

    if (this.failure) {
      return this.answer(response, this.failure.status, this.failure.body);
    }
    if (!this.isKnownClient(request)) {
      return this.answer(response, 401, { error: 'invalid_client' });
    }
    if (request.url === '/oauth2/revoke') {
      const token = form.get('token') ?? '';
      this.refreshTokens.delete(token);
      this.revoked.push(token);
      return this.answer(response, 200);
    }
    if (form.get('grant_type') === 'refresh_token') {
      this.renewals++;
      const token = form.get('refresh_token') ?? '';
      const username = this.refreshTokens.get(token);
      this.refreshTokens.delete(token);
      await delay(this.renewalDelayMillis);
      return username ? this.issue(response, username) : this.reject(response);
    }
    if (form.get('grant_type') === PASSWORD_GRANT) {
      this.logins++;
      return form.get('password') === PASSWORD
        ? this.issue(response, form.get('username')!)
        : this.reject(response);
    }
    this.answer(response, 400, { error: 'unsupported_grant_type' });
  }

  private isKnownClient(request: IncomingMessage): boolean {
    const credentials = Buffer.from(
      (request.headers.authorization ?? '').replace('Basic ', ''),
      'base64',
    ).toString();
    return decodeURIComponent(credentials) === `bff-dashboard:${CLIENT_SECRET}`;
  }

  private issue(response: ServerResponse, username: string): void {
    const refreshToken = randomUUID();
    this.refreshTokens.set(refreshToken, username);
    const claims = {
      sub: username,
      name: 'Ana Lima',
      email: `${username}@example.com`,
      jti: randomUUID(),
    };
    const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const accessToken = `header.${payload}.signature`;
    this.issued.push(accessToken, refreshToken);
    this.answer(response, 200, {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: this.accessTokenSeconds,
    });
  }

  private reject(response: ServerResponse): void {
    this.answer(response, 400, { error: 'invalid_grant' });
  }

  private answer(response: ServerResponse, status: number, body?: unknown) {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  }
}
