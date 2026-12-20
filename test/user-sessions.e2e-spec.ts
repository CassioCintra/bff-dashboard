import type { Browser } from './support/browser.js';
import { PASSWORD } from './support/gateway.js';
import { Stack } from './support/stack.js';

const FIREFOX =
  'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
const SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

interface Summary {
  id: string;
  current: boolean;
  browser: string | null;
  openedAt: string | null;
  lastUsedAt: string;
}

describe('User sessions', () => {
  let stack: Stack;
  let computer: Browser;
  let phone: Browser;

  beforeAll(async () => {
    stack = await Stack.start();
  });

  beforeEach(async () => {
    stack.gateway.reset();
    computer = stack.browser();
    phone = stack.browser(computer.username);
    await computer.login(PASSWORD, { 'User-Agent': FIREFOX });
    await phone.login(PASSWORD, { 'User-Agent': SAFARI });
  });

  afterAll(() => stack.stop());

  async function list(browser: Browser): Promise<Summary[]> {
    return (await browser.get('/api/sessions')).body as Summary[];
  }

  async function isOpen(browser: Browser): Promise<boolean> {
    return (await browser.get('/api/session')).status === 200;
  }

  it('should list the open sessions with the current one first', async () => {
    expect(await list(computer)).toMatchObject([
      {
        current: true,
        browser: 'Firefox',
        system: 'Linux',
        address: expect.stringMatching(/127\.0\.0\.1|::1/) as string,
      },
      { current: false, browser: 'Safari', system: 'iOS' },
    ]);
    expect((await list(phone))[0]).toMatchObject({ browser: 'Safari' });
  });

  it('should show when the session was opened and last used', async () => {
    const before = (await list(phone))[1]!;
    await isOpen(computer);
    const after = (await list(phone))[1]!;
    expect(after.openedAt).toBe(before.openedAt);
    expect(Date.parse(after.lastUsedAt)).toBeGreaterThan(
      Date.parse(before.lastUsedAt),
    );
  });

  it('should show an unknown device when the browser is not recognized', async () => {
    const other = stack.browser();
    await other.login(PASSWORD, { 'User-Agent': 'something' });
    expect(await list(other)).toMatchObject([{ browser: null, system: null }]);
  });

  it('should not show the cookie value nor the sessions of somebody else', async () => {
    const other = stack.browser();
    await other.login();
    expect(await list(other)).toHaveLength(1);
    const answer = (await computer.get('/api/sessions')).text;
    for (const browser of [computer, phone, other]) {
      expect(answer).not.toContain(browser.cookies.get('session'));
    }
  });

  it('should not accept the listed id as a cookie', async () => {
    const [{ id }] = (await list(computer)) as [Summary];
    const intruder = stack.browser();
    intruder.cookies.set('session', id);
    expect(await isOpen(intruder)).toBe(false);
  });

  it('should end the chosen session and revoke its refresh token', async () => {
    const refreshToken = stack.gateway.issued.at(-1);
    const { id } = (await list(computer))[1]!;
    const path = `/api/sessions/${id}`;
    expect((await computer.change('delete', path)).status).toBe(204);
    expect(await isOpen(phone)).toBe(false);
    expect(await isOpen(computer)).toBe(true);
    expect(await list(computer)).toHaveLength(1);
    expect(stack.gateway.revoked).toContain(refreshToken);
    expect((await computer.change('delete', path)).status).toBe(404);
  });

  it('should clear the cookie when the chosen session is the current one', async () => {
    const { id } = (await list(computer))[0]!;
    await computer.change('delete', `/api/sessions/${id}`);
    expect(computer.cookies.size).toBe(0);
    expect(await isOpen(phone)).toBe(true);
  });

  it('should not end the session of somebody else', async () => {
    const other = stack.browser();
    await other.login();
    const { id } = (await list(computer))[0]!;
    const response = await other.change('delete', `/api/sessions/${id}`);
    expect(response.status).toBe(404);
    expect(await isOpen(computer)).toBe(true);
  });

  it('should end all the other sessions', async () => {
    const tablet = stack.browser(computer.username);
    const other = stack.browser();
    await tablet.login();
    await other.login();
    const response = await computer.change('delete', '/api/sessions/others');
    expect(response.status).toBe(204);
    const open = await Promise.all(
      [computer, phone, tablet, other].map(isOpen),
    );
    expect(open).toEqual([true, false, false, true]);
  });

  it('should end the other sessions when the login service is unavailable', async () => {
    stack.gateway.failure = { status: 503 };
    const response = await computer.change('delete', '/api/sessions/others');
    expect(response.status).toBe(204);
    expect(await isOpen(phone)).toBe(false);
  });

  it('should require a session and the CSRF token', async () => {
    const { id } = (await list(computer))[1]!;
    const headers = { 'X-CSRF-Token': 'wrong' };
    const refused = await computer.remove(`/api/sessions/${id}`, headers);
    expect(refused.status).toBe(403);
    expect((await stack.browser().get('/api/sessions')).status).toBe(401);
    expect(await isOpen(phone)).toBe(true);
  });

  it('should forget the session when the person logs out', async () => {
    await phone.logout(await phone.csrfToken());
    expect(await list(computer)).toHaveLength(1);
  });

  it('should list a session opened before the index existed', async () => {
    const indexes = await stack.redis.keys('bff:user-sessions:*');
    await stack.redis.del(...indexes);
    expect(await list(computer)).toHaveLength(1);
    await isOpen(phone);
    expect(await list(computer)).toHaveLength(2);
  });

  it('should not list a session that expired', async () => {
    const { id } = (await list(computer))[1]!;
    await stack.redis.del(`bff:session:${id}`);
    expect(await list(computer)).toHaveLength(1);
  });
});
