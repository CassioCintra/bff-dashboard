import { setTimeout as delay } from 'node:timers/promises';
import { Stack } from './support/stack.js';

describe('Session', () => {
  let stack: Stack;

  beforeAll(async () => {
    stack = await Stack.start();
  });

  beforeEach(() => {
    stack.authorizationServer.reset();
  });

  afterAll(() => stack.stop());

  async function loginWithExpiredToken() {
    const browser = stack.browser();
    stack.authorizationServer.accessTokenSeconds = 1;
    await browser.login();
    stack.authorizationServer.accessTokenSeconds = 300;
    return browser;
  }

  it('should answer 401 when there is no session', async () => {
    const response = await stack.browser().get('/api/session');
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      title: 'Unauthorized',
      status: 401,
      instance: '/api/session',
    });
  });

  it('should renew once when several requests arrive together', async () => {
    const browser = await loginWithExpiredToken();
    stack.authorizationServer.renewalDelayMillis = 300;
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => browser.get('/api/session')),
    );
    expect(responses.map(({ status }) => status)).toEqual(Array(10).fill(200));
    expect(stack.authorizationServer.renewals).toBe(1);
  });

  it('should use the new refresh token when it renews again', async () => {
    const browser = stack.browser();
    stack.authorizationServer.accessTokenSeconds = 1;
    await browser.login();
    expect((await browser.get('/api/session')).status).toBe(200);
    expect((await browser.get('/api/session')).status).toBe(200);
    expect(stack.authorizationServer.renewals).toBe(2);
  });

  it('should end the session when the renewal is rejected', async () => {
    const browser = await loginWithExpiredToken();
    stack.authorizationServer.forgetRefreshTokens();
    expect((await browser.get('/api/session')).status).toBe(401);
    expect(browser.cookies.has('session')).toBe(false);
  });

  it('should keep the session when the login service is unavailable', async () => {
    const browser = await loginWithExpiredToken();
    stack.authorizationServer.failure = { status: 503 };
    expect((await browser.get('/api/session')).status).toBe(503);
    stack.authorizationServer.failure = undefined;
    expect((await browser.get('/api/session')).status).toBe(200);
  });

  it('should refuse the logout when the CSRF token is missing or from another session', async () => {
    const browser = stack.browser();
    const other = stack.browser();
    await browser.login();
    await other.login();
    const foreign = await other.csrfToken();
    await browser.csrfToken();
    expect((await browser.post('/auth/logout')).status).toBe(403);
    expect((await browser.logout(foreign)).status).toBe(403);
    expect((await browser.get('/api/session')).status).toBe(200);
  });

  it('should end the session and revoke the refresh token when the person logs out', async () => {
    const browser = stack.browser();
    await browser.login();
    const id = browser.cookies.get('session')!;
    const refreshToken = stack.authorizationServer.issued.at(-1);
    const response = await browser.logout(await browser.csrfToken());
    expect(response.status).toBe(204);
    expect(stack.authorizationServer.revoked).toContain(refreshToken);
    expect(browser.cookies.size).toBe(0);
    browser.cookies.set('session', id);
    expect((await browser.get('/api/session')).status).toBe(401);
  });

  it('should end the session when the refresh token cannot be revoked', async () => {
    const browser = stack.browser();
    await browser.login();
    const csrfToken = await browser.csrfToken();
    const id = browser.cookies.get('session')!;
    stack.authorizationServer.failure = { status: 503 };
    expect((await browser.logout(csrfToken)).status).toBe(204);
    browser.cookies.set('session', id);
    expect((await browser.get('/api/session')).status).toBe(401);
  });

  it('should not reopen the session when the logout happens during a renewal', async () => {
    const browser = stack.browser();
    await browser.login();
    const csrfToken = await browser.csrfToken();
    await browser.logout(csrfToken);
    const before = stack.authorizationServer.activeRefreshTokens();

    stack.authorizationServer.accessTokenSeconds = 1;
    await browser.login();
    const token = await browser.csrfToken();
    stack.authorizationServer.renewalDelayMillis = 500;
    const renewals = stack.authorizationServer.renewals;
    const renewing = browser.get('/api/session');
    await vi.waitUntil(
      () => stack.authorizationServer.renewals > renewals,
      5_000,
    );
    expect((await browser.logout(token)).status).toBe(204);
    expect((await renewing).status).toBe(401);
    expect(stack.authorizationServer.activeRefreshTokens()).toBe(before);
  });

  it('should answer UP when Redis is available', async () => {
    const response = await stack.browser().get('/health');
    expect(response.body).toEqual({ status: 'UP' });
  });
});

describe('Session limits', () => {
  let stack: Stack;

  beforeAll(async () => {
    stack = await Stack.start({
      PUBLIC_URL: 'https://app.switchboard.io',
      SESSION_IDLE_SECONDS: '2',
      SESSION_LIFETIME_SECONDS: '4',
    });
  });

  afterAll(() => stack.stop());

  it('should protect the cookies when the address is https', async () => {
    const login = await stack.browser().login();
    expect(login.get('Set-Cookie')!.join()).toMatch(
      /__Host-session=[^,]*Path=\/; HttpOnly; Secure; SameSite=Strict/,
    );
  });

  it('should end the session when it stays idle', async () => {
    const browser = stack.browser();
    await browser.login();
    await delay(2_200);
    expect((await browser.get('/api/session')).status).toBe(401);
  });

  it('should end the session when it reaches its lifetime, even in use', async () => {
    const browser = stack.browser();
    await browser.login();
    for (let second = 1; second <= 3; second++) {
      await delay(1_000);
      expect((await browser.get('/api/session')).status).toBe(200);
    }
    await delay(1_200);
    expect((await browser.get('/api/session')).status).toBe(401);
  });
});
