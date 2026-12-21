import type { Browser } from './support/browser.js';
import { Stack } from './support/stack.js';

const WORKSPACE = '6f1b7c1e-52a5-4b8e-9d0b-0f5a3f0f1a01';
const OTHER = '6f1b7c1e-52a5-4b8e-9d0b-0f5a3f0f1a02';
const RESOURCE = '6f1b7c1e-52a5-4b8e-9d0b-0f5a3f0f1a03';
const API = `/api/workspaces/${WORKSPACE}`;
const SERVICE = `/workspaces/${WORKSPACE}`;

describe('Workspace', () => {
  let stack: Stack;
  let browser: Browser;

  beforeAll(async () => {
    stack = await Stack.start();
  });

  beforeEach(async () => {
    stack.gateway.reset();
    browser = stack.browser();
    await browser.login();
  });

  afterAll(() => stack.stop());

  describe('token', () => {
    it('should use the token of the workspace in the address', async () => {
      stack.gateway.willAnswer(`GET ${SERVICE}/members`, 200, []);
      const identity = stack.gateway.issued.at(-2);
      const response = await browser.get(`${API}/members`);
      expect(response.status).toBe(200);
      expect(stack.gateway.exchanges).toEqual([
        { workspace: WORKSPACE, subject: identity },
      ]);
      expect(stack.gateway.calls[0]!.token).toBe(stack.gateway.issued.at(-1));
    });

    it('should use the login token when no workspace was chosen', async () => {
      const workspaces = [{ id: WORKSPACE, name: 'Acme', role: 'ADMIN' }];
      stack.gateway.willAnswer('GET /me/workspaces', 200, workspaces);
      const identity = stack.gateway.issued.at(-2);
      const response = await browser.get('/api/workspaces');
      expect(response.body).toEqual(workspaces);
      expect(stack.gateway.exchanges).toEqual([]);
      expect(stack.gateway.calls[0]!.token).toBe(identity);
    });

    it('should reuse the token only in the same workspace and session', async () => {
      stack.gateway.willAnswer(`GET ${SERVICE}/members`, 200, []);
      stack.gateway.willAnswer(`GET /workspaces/${OTHER}/members`, 200, []);
      const another = stack.browser();
      await another.login();
      await browser.get(`${API}/members`);
      await browser.get(`${API}/members`);
      expect(stack.gateway.exchanges).toHaveLength(1);
      await browser.get(`/api/workspaces/${OTHER}/members`);
      await another.get(`${API}/members`);
      expect(stack.gateway.exchanges).toHaveLength(3);
      const tokens = stack.gateway.calls.map(({ token }) => token);
      expect(new Set(tokens).size).toBe(3);
    });

    it('should keep the token encrypted for at most one minute', async () => {
      stack.gateway.willAnswer(`GET ${SERVICE}/members`, 200, []);
      await stack.redis.flushall();
      await browser.login();
      await browser.get(`${API}/members`);
      const [key, ...others] = await stack.redis.keys('bff:workspace-token:*');
      expect(others).toEqual([]);
      expect(await stack.redis.pttl(key!)).toBeLessThanOrEqual(60_000);
      const stored = (await stack.redis.get(key!))!;
      const content = key! + stored + Buffer.from(stored, 'base64').toString();
      expect(content).not.toContain('workspace-token-');
      expect(content).not.toContain(WORKSPACE);
    });

    it('should not keep a token that is about to expire', async () => {
      stack.gateway.willAnswer(`GET ${SERVICE}/members`, 200, []);
      stack.gateway.accessTokenSeconds = 20;
      await browser.get(`${API}/members`);
      await browser.get(`${API}/members`);
      expect(stack.gateway.exchanges).toHaveLength(2);
    });

    it.each([
      ['access_denied', 403],
      ['invalid_grant', 401],
      ['temporarily_unavailable', 503],
    ])(
      'should refuse the call when the exchange gives %s',
      async (code, status) => {
        stack.gateway.exchangeError = code;
        const response = await browser.get(`${API}/members`);
        expect(response.status).toBe(status);
        expect(stack.gateway.calls).toEqual([]);
      },
    );

    it('should never show a token to the browser', async () => {
      stack.gateway.willAnswer(`GET ${SERVICE}/members`, 200, []);
      const response = await browser.get(`${API}/members`);
      const answer = JSON.stringify([response.headers, response.body]);
      for (const token of stack.gateway.issued) {
        expect(answer).not.toContain(token);
      }
    });
  });

  describe('protection', () => {
    it('should answer 401 when there is no session', async () => {
      const response = await stack.browser().get(`${API}/flags`);
      expect(response.status).toBe(401);
      expect(stack.gateway.calls).toEqual([]);
    });

    it('should refuse a change without the CSRF token', async () => {
      const body = { name: 'Acme', slug: 'acme' };
      const response = await browser.post('/api/workspaces', { body });
      expect(response.status).toBe(403);
      expect(stack.gateway.calls).toEqual([]);
    });

    it.each([
      '/api/workspaces/acme/members',
      `${API}/audit-events/last`,
      `${API}/audit-events?size=500`,
      `${API}/audit-events?from=yesterday`,
      `${API}/audit-events?source=OTHER`,
    ])('should refuse the invalid address %s', async (path) => {
      expect((await browser.get(path)).status).toBe(400);
      expect(stack.gateway.exchanges).toEqual([]);
    });

    it.each([
      ['delete', `${API}/flags/%2E%2E`, undefined],
      ['delete', `${API}/members/%2e`, undefined],
      ['post', '/api/workspaces', { name: ' ', slug: 'acme' }],
      ['post', `${API}/invites`, { email: 'ana', role: 'ADMIN' }],
      ['post', `${API}/invites`, { email: 'ana@example.com', role: 'OWNER' }],
      ['post', `${API}/applications`, { name: 'x'.repeat(101) }],
      ['post', `${API}/flags`, { flagName: 'checkout' }],
      ['patch', `${API}/flags/checkout`, {}],
      ['patch', `${API}/flags/checkout`, { environments: { dev: true } }],
      ['put', `${API}/flags/checkout/environments/dev`, { enabled: 'yes' }],
    ] as const)(
      'should refuse the invalid change %s %s',
      async (method, path, body) => {
        expect((await browser.change(method, path, body)).status).toBe(400);
        expect(stack.gateway.calls).toEqual([]);
      },
    );

    it('should keep an unusual name inside its part of the address', async () => {
      await browser.change('delete', `${API}/members/a%2Fb%3Fc`);
      expect(stack.gateway.calls[0]!.path).toBe(`${SERVICE}/members/a%2Fb%3Fc`);
    });

    it('should not let the browser keep the answers', async () => {
      stack.gateway.willAnswer(`GET ${SERVICE}/members`, 200, []);
      const response = await browser.get(`${API}/members`);
      expect(response.headers['cache-control']).toBe('no-store');
    });
  });

  describe('errors', () => {
    it.each([403, 404, 409, 410])(
      'should repeat the reason of a %i',
      async (status) => {
        const body = { status, detail: 'The reason.', instance: '/internal' };
        stack.gateway.willAnswer(`GET ${SERVICE}/members`, status, body);
        const response = await browser.get(`${API}/members`);
        expect(response.status).toBe(status);
        expect(response.body).toMatchObject({
          detail: 'The reason.',
          instance: `${API}/members`,
        });
      },
    );

    it.each([
      [401, 503],
      [429, 429],
      [500, 503],
      [503, 503],
    ])(
      'should answer a %i as %i, without details',
      async (received, expected) => {
        const body = { detail: 'internal detail' };
        stack.gateway.willAnswer(`GET ${SERVICE}/members`, received, body);
        const response = await browser.get(`${API}/members`);
        expect(response.status).toBe(expected);
        expect(response.text).not.toContain('internal detail');
        expect(browser.cookies.has('session')).toBe(true);
      },
    );
  });

  it('should send the correlator and the address of the person', async () => {
    stack.gateway.willAnswer('GET /me/workspaces', 200, []);
    const response = await browser.get('/api/workspaces');
    const { headers } = stack.gateway.calls[0]!;
    expect(headers['x-correlator']).toBe(response.headers['x-correlator']);
    expect(headers['x-forwarded-for']).toMatch(/127\.0\.0\.1|::1/);
  });

  describe('reading', () => {
    it.each([
      [`${API}/members`, `${SERVICE}/members`, {}],
      [`${API}/invites`, `${SERVICE}/invites`, {}],
      [`${API}/applications`, `${SERVICE}/applications`, {}],
      [
        `${API}/flags?service=orders&env=dev&q=new`,
        '/flags/flags',
        { service: 'orders', env: 'dev', q: 'new' },
      ],
      [
        `${API}/audit-events?source=FLAG_EVENT&from=2026-12-01T00:00:00Z&page=1`,
        '/audit/events',
        {
          source: 'FLAG_EVENT',
          from: '2026-12-01T00:00:00Z',
          page: '1',
          size: '20',
          sort: 'occurredAt,desc',
        },
      ],
      [`${API}/audit-events/${RESOURCE}`, `/audit/events/${RESOURCE}`, {}],
    ])('should read %s', async (path, service, query) => {
      stack.gateway.willAnswer(`GET ${service}`, 200, { found: true });
      const response = await browser.get(path);
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ found: true });
      expect(stack.gateway.calls[0]!.query).toEqual(query);
    });
  });

  describe('changing', () => {
    const flag = { flagName: 'checkout', serviceName: 'orders' };
    const invite = { email: 'bob@example.com', role: 'EDITOR' };

    it.each([
      [
        'post',
        '/api/workspaces',
        'POST /workspaces',
        201,
        { name: 'Acme', slug: 'acme' },
      ],
      ['post', `${API}/access`, `POST ${SERVICE}/access`, 204, undefined],
      [
        'patch',
        `${API}/members/bob/role`,
        `PATCH ${SERVICE}/members/bob/role`,
        204,
        { role: 'VIEWER' },
      ],
      [
        'delete',
        `${API}/members/bob`,
        `DELETE ${SERVICE}/members/bob`,
        204,
        undefined,
      ],
      ['post', `${API}/invites`, `POST ${SERVICE}/invites`, 201, invite],
      [
        'post',
        `${API}/invites/${RESOURCE}/resend`,
        `POST ${SERVICE}/invites/${RESOURCE}/resend`,
        200,
        undefined,
      ],
      [
        'delete',
        `${API}/invites/${RESOURCE}`,
        `DELETE ${SERVICE}/invites/${RESOURCE}`,
        204,
        undefined,
      ],
      [
        'post',
        `${API}/applications`,
        `POST ${SERVICE}/applications`,
        201,
        { name: 'Checkout' },
      ],
      [
        'post',
        `${API}/applications/${RESOURCE}/secret`,
        `POST ${SERVICE}/applications/${RESOURCE}/secret`,
        200,
        undefined,
      ],
      [
        'delete',
        `${API}/applications/${RESOURCE}`,
        `DELETE ${SERVICE}/applications/${RESOURCE}`,
        204,
        undefined,
      ],
      [
        'patch',
        `${API}/flags/checkout`,
        'PATCH /flags/flags/checkout',
        200,
        { owner: 'ana' },
      ],
      [
        'put',
        `${API}/flags/checkout/environments/dev`,
        'PUT /flags/flags/checkout/environments/dev',
        200,
        { enabled: true },
      ],
      [
        'delete',
        `${API}/flags/checkout`,
        'DELETE /flags/flags/checkout',
        204,
        undefined,
      ],
    ] as const)(
      'should send %s %s',
      async (method, path, route, status, body) => {
        const answer = status === 204 ? undefined : { changed: true };
        stack.gateway.willAnswer(route, status, answer);
        const response = await browser.change(method, path, body);
        expect(response.status).toBe(status);
        expect(response.body).toEqual(answer ?? {});
        expect(stack.gateway.calls.map((call) => call.body)).toEqual([body]);
      },
    );

    it('should create only flags that are on or off', async () => {
      stack.gateway.willAnswer('POST /flags/flags', 201, flag);
      const response = await browser.change('post', `${API}/flags`, flag);
      expect(response.status).toBe(201);
      expect(stack.gateway.calls[0]!.body).toEqual({
        ...flag,
        type: 'BOOLEAN',
      });
    });
  });

  describe('received invite', () => {
    it('should show the invite to somebody without a session', async () => {
      const info = {
        workspaceName: 'Acme',
        status: 'PENDING',
        invitedBy: 'Ana Lima',
      };
      stack.gateway.willAnswer('POST /invites/info', 200, info);
      const response = await stack
        .browser()
        .post('/api/invites/info', { body: { token: RESOURCE } });
      expect(response.status).toBe(200);
      expect(response.body).toEqual(info);
      expect(stack.gateway.calls).toMatchObject([
        { token: undefined, body: { token: RESOURCE } },
      ]);
    });

    it('should refuse to look up an invite without a valid token', async () => {
      const browser = stack.browser();
      for (const body of [{}, { token: 'abc' }, { token: RESOURCE, x: 1 }]) {
        const response = await browser.post('/api/invites/info', { body });
        expect(response.status).toBe(400);
      }
      expect(stack.gateway.calls).toEqual([]);
    });

    it('should not show the invite to another site', async () => {
      const response = await stack.browser().post('/api/invites/info', {
        body: { token: RESOURCE },
        headers: { Origin: 'https://evil.example' },
      });
      expect(response.status).toBe(403);
      expect(stack.gateway.calls).toEqual([]);
    });

    it('should no longer take the token in the path', async () => {
      const response = await stack.browser().get(`/api/invites/${RESOURCE}`);
      expect(response.status).toBe(404);
      expect(stack.gateway.calls).toEqual([]);
    });

    it('should accept the invite with the login token', async () => {
      stack.gateway.willAnswer('POST /invites/accept', 200, {
        workspaceId: WORKSPACE,
      });
      const identity = stack.gateway.issued.at(-2);
      const path = '/api/invites/accept';
      const body = { token: RESOURCE };
      expect((await stack.browser().post(path, { body })).status).toBe(403);
      const response = await browser.change('post', path, body);
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ workspaceId: WORKSPACE });
      expect(stack.gateway.calls).toMatchObject([
        { token: identity, body: { token: RESOURCE } },
      ]);
    });
  });
});
