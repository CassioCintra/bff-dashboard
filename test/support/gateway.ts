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
const TOKEN_EXCHANGE_GRANT = 'urn:ietf:params:oauth:grant-type:token-exchange';

interface Answer {
  status: number;
  body?: unknown;
}

export interface Call {
  method: string;
  path: string;
  query: Record<string, string>;
  token: string | undefined;
  body: unknown;
  headers: IncomingHttpHeaders;
}

export class Gateway {
  accessTokenSeconds = 300;
  renewalDelayMillis = 0;
  renewals = 0;
  logins = 0;
  failure?: Answer;
  exchangeError?: string;
  readonly exchanges: { workspace: string; subject: string }[] = [];
  readonly calls: Call[] = [];
  private readonly answers = new Map<string, Answer>();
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
    this.exchangeError = undefined;
    this.exchanges.length = 0;
    this.calls.length = 0;
    this.answers.clear();
  }

  willAnswer(route: string, status: number, body?: unknown): void {
    this.answers.set(route, { status, body });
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
    const content = Buffer.concat(chunks).toString();
    const form = new URLSearchParams(content);
    this.lastHeaders = request.headers;

    if (this.failure) {
      return this.answer(response, this.failure.status, this.failure.body);
    }
    if (!request.url?.startsWith('/oauth2/')) {
      return this.answerService(request, response, content);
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
    if (form.get('grant_type') === TOKEN_EXCHANGE_GRANT) {
      return this.exchange(response, form);
    }
    this.answer(response, 400, { error: 'unsupported_grant_type' });
  }

  private exchange(response: ServerResponse, form: URLSearchParams): void {
    const workspace = form.get('audience')!;
    this.exchanges.push({ workspace, subject: form.get('subject_token')! });
    if (this.exchangeError) {
      return this.answer(response, 400, { error: this.exchangeError });
    }
    const accessToken = `workspace-token-${workspace}-${randomUUID()}`;
    this.issued.push(accessToken);
    this.answer(response, 200, {
      access_token: accessToken,
      issued_token_type: 'urn:ietf:params:oauth:token-type:access_token',
      token_type: 'Bearer',
      expires_in: this.accessTokenSeconds,
    });
  }

  private answerService(
    request: IncomingMessage,
    response: ServerResponse,
    content: string,
  ): void {
    const url = new URL(request.url!, 'http://gateway');
    const method = request.method!;
    this.calls.push({
      method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      token: request.headers.authorization?.replace('Bearer ', ''),
      body: content ? (JSON.parse(content) as unknown) : undefined,
      headers: request.headers,
    });
    const answer = this.answers.get(`${method} ${url.pathname}`);
    this.answer(response, answer?.status ?? 404, answer?.body);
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
