import { PASSWORD } from './support/gateway.js';
import { Stack } from './support/stack.js';

const PATH = '/auth/register';

describe('Registration', () => {
  let stack: Stack;
  const person = {
    username: 'ana.lima',
    email: 'ana@example.com',
    password: PASSWORD,
    fullName: 'Ana Lima',
  };
  const registered = { username: person.username, email: person.email };

  beforeAll(async () => {
    stack = await Stack.start();
  });

  beforeEach(() => {
    stack.gateway.reset();
    stack.gateway.willAnswer(`POST ${PATH}`, 201, registered);
  });

  afterAll(() => stack.stop());

  it('should register the person without opening a session', async () => {
    const browser = stack.browser();
    const body = { ...person, email: 'Ana@Example.com' };
    const response = await browser.post(PATH, { body });
    expect(response.status).toBe(201);
    expect(response.body).toEqual(registered);
    expect(browser.cookies.size).toBe(0);
    expect(stack.gateway.calls).toMatchObject([
      { path: PATH, token: undefined, body: person },
    ]);
  });

  it.each([
    ['username', 'Ana'],
    ['username', 'ab'],
    ['username', '..'],
    ['username', 'ana/lima'],
    ['username', 'a'.repeat(51)],
    ['email', 'ana'],
    ['password', 'short'],
    ['password', 'x'.repeat(73)],
    ['password', 'á'.repeat(40)],
    ['fullName', ' '],
    ['role', 'ADMIN'],
  ])('should refuse the registration when %s is %s', async (field, value) => {
    const body = { ...person, [field]: value };
    const response = await stack.browser().post(PATH, { body });
    expect(response.status).toBe(400);
    expect(stack.gateway.calls).toEqual([]);
  });

  it('should show the reason when the username is already in use', async () => {
    const message = 'The username is already in use.';
    stack.gateway.willAnswer(`POST ${PATH}`, 409, { message });
    const response = await stack.browser().post(PATH, { body: person });
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ detail: message, instance: PATH });
  });

  it('should refuse a registration sent by another site', async () => {
    const headers = { Origin: 'https://evil.example' };
    const response = await stack
      .browser()
      .post(PATH, { body: person, headers });
    expect(response.status).toBe(403);
    expect(stack.gateway.calls).toEqual([]);
  });
});
