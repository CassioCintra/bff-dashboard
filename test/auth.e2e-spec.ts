import { PASSWORD } from './support/authorization-server.js';
import { Stack } from './support/stack.js';

const MAXIMUM_FAILURES = 5;

describe('Login', () => {
  let stack: Stack;

  beforeAll(async () => {
    stack = await Stack.start({ TRUSTED_PROXIES: '127.0.0.1,::1' });
  });

  beforeEach(() => stack.authorizationServer.reset());

  afterAll(() => stack.stop());

  it('should open a session when the credentials are right', async () => {
    const browser = stack.browser();
    const user = {
      id: browser.username,
      name: 'Ana Lima',
      email: `${browser.username}@example.com`,
    };
    const login = await browser.login();
    expect(login.status).toBe(200);
    expect(login.body).toEqual({ user });
    expect(login.headers['cache-control']).toBe('no-store');
    expect(login.get('Set-Cookie')!.join()).toMatch(
      /^session=[^,]*Path=\/; HttpOnly; SameSite=Strict$/,
    );
    const session = await browser.get('/api/session');
    expect(session.status).toBe(200);
    expect(session.headers['cache-control']).toBe('no-store');
    expect(session.body).toEqual({ user, csrfToken: expect.any(String) });
  });

  it('should keep tokens, password and session ids out of reach when they are stored', async () => {
    const browser = stack.browser();
    const login = await browser.login();
    const session = await browser.get('/api/session');
    const seen = JSON.stringify([login.headers, login.body, session.body]);
    const keys = await stack.redis.keys('*');
    const stored = JSON.stringify([keys, await stack.redis.mget(keys)]);
    expect(keys.length).toBeGreaterThan(0);
    expect(stored).not.toContain(browser.cookies.get('session'));
    expect(stored).not.toContain(PASSWORD);
    for (const token of stack.authorizationServer.issued) {
      expect(seen).not.toContain(token);
      expect(stored).not.toContain(token);
    }
  });

  it('should answer 401 when the password is wrong', async () => {
    const browser = stack.browser();
    const response = await browser.login('wrong');
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      detail: 'The username or password is incorrect.',
      instance: '/auth/login',
    });
    expect(browser.cookies.size).toBe(0);
  });

  it('should block the user when the password is wrong too many times', async () => {
    const browser = stack.browser();
    for (let failure = 1; failure <= MAXIMUM_FAILURES; failure++) {
      expect((await browser.login('wrong')).status).toBe(401);
    }
    const blocked = await browser.login();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(50);
    expect(Number(blocked.headers['retry-after'])).toBeLessThanOrEqual(60);
    expect(stack.authorizationServer.logins).toBe(MAXIMUM_FAILURES);
    expect((await stack.browser().login()).status).toBe(200);
  });

  it('should not let simultaneous attempts go over the limit', async () => {
    const browser = stack.browser();
    await Promise.all(Array.from({ length: 20 }, () => browser.login('wrong')));
    expect(stack.authorizationServer.logins).toBe(MAXIMUM_FAILURES);
  });

  it('should forget the failures when the person logs in', async () => {
    const browser = stack.browser();
    for (let round = 1; round <= 2; round++) {
      for (let failure = 1; failure < MAXIMUM_FAILURES; failure++) {
        await browser.login('wrong');
      }
      expect((await browser.login()).status).toBe(200);
    }
  });

  it('should not count the attempt when the login service is unavailable', async () => {
    const browser = stack.browser();
    stack.authorizationServer.failure = { status: 503 };
    for (let attempt = 0; attempt <= MAXIMUM_FAILURES; attempt++) {
      expect((await browser.login()).status).toBe(503);
    }
    stack.authorizationServer.failure = undefined;
    expect((await browser.login()).status).toBe(200);
  });

  it('should answer 503 when the login service cannot read the user', async () => {
    stack.authorizationServer.failure = {
      status: 400,
      body: { error: 'temporarily_unavailable' },
    };
    expect((await stack.browser().login()).status).toBe(503);
  });

  it('should answer 429 when the gateway limits the address', async () => {
    stack.authorizationServer.failure = { status: 429 };
    expect((await stack.browser().login()).status).toBe(429);
  });

  it.each([
    ['another site', 'https://evil.example', 403],
    ['an isolated page', 'null', 403],
    ['the dashboard', 'http://localhost:3000', 200],
  ])('should check the origin when it is %s', async (_, Origin, status) => {
    const response = await stack.browser().login(PASSWORD, { Origin });
    expect(response.status).toBe(status);
  });

  it.each([
    ['a form', 'application/x-www-form-urlencoded', 'username=a&password=b'],
    ['plain text', 'text/plain', '{"username":"a","password":"b"}'],
    ['broken JSON', 'application/json', '{"username":'],
    ['incomplete', 'application/json', '{"username":"a"}'],
  ])('should answer 400 when the body is %s', async (_, type, body) => {
    const headers = { 'Content-Type': type };
    const response = await stack
      .browser()
      .post('/auth/login', { body, headers });
    expect(response.status).toBe(400);
    expect(stack.authorizationServer.logins).toBe(0);
  });

  it('should end the previous session when the person logs in again', async () => {
    const browser = stack.browser();
    await browser.login();
    const old = stack.browser();
    old.cookies.set('session', browser.cookies.get('session')!);
    await browser.login();
    expect((await old.get('/api/session')).status).toBe(401);
    expect((await browser.get('/api/session')).status).toBe(200);
  });

  it('should tell the gateway who is calling when a trusted proxy informs it', async () => {
    const headers = { 'X-Forwarded-For': '203.0.113.7' };
    const response = await stack.browser().login(PASSWORD, headers);
    const sent = stack.authorizationServer.lastHeaders;
    expect(sent['x-forwarded-for']).toBe('203.0.113.7');
    expect(sent['x-correlator']).toBe(response.headers['x-correlator']);
  });
});

describe('Login without trusted proxies', () => {
  it('should ignore the informed address when nobody is trusted', async () => {
    const stack = await Stack.start();
    try {
      const headers = { 'X-Forwarded-For': '203.0.113.7' };
      await stack.browser().login(PASSWORD, headers);
      const sent = stack.authorizationServer.lastHeaders;
      expect(sent['x-forwarded-for']).toMatch(/^(127\.0\.0\.1|::1)$/);
    } finally {
      await stack.stop();
    }
  });
});
