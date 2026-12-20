import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { PASSWORD } from './gateway.js';

interface Options {
  body?: string | object;
  headers?: Record<string, string>;
}

export class Browser {
  readonly cookies = new Map<string, string>();
  constructor(
    private readonly application: INestApplication,
    readonly username = `user-${randomUUID()}`,
  ) {}

  get(path: string): Promise<Response> {
    return this.send('get', path);
  }

  post(path: string, options?: Options): Promise<Response> {
    return this.send('post', path, options);
  }

  async change(
    method: 'post' | 'put' | 'patch' | 'delete',
    path: string,
    body?: object,
  ): Promise<Response> {
    const headers = { 'X-CSRF-Token': await this.csrfToken() };
    return this.send(method, path, { body, headers });
  }

  remove(path: string, headers: Record<string, string>): Promise<Response> {
    return this.send('delete', path, { headers });
  }

  login(
    password = PASSWORD,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const body = { username: this.username, password };
    return this.post('/auth/login', { body, headers });
  }

  logout(csrfToken: string): Promise<Response> {
    const headers = { 'X-CSRF-Token': csrfToken };
    return this.post('/auth/logout', { headers });
  }

  async csrfToken(): Promise<string> {
    const response = await this.get('/api/session');
    return (response.body as { csrfToken: string }).csrfToken;
  }

  private async send(
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    path: string,
    { body, headers = {} }: Options = {},
  ): Promise<Response> {
    const server = this.application.getHttpServer() as App;
    const call = request(server)[method](path).set(headers);
    const cookies = [...this.cookies].map((cookie) => cookie.join('='));
    if (cookies.length) void call.set('Cookie', cookies.join('; '));
    const response = await (body === undefined ? call : call.send(body));
    for (const cookie of response.get('Set-Cookie') ?? []) this.keep(cookie);
    return response;
  }

  private keep(cookie: string): void {
    const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie)!;
    if (value) this.cookies.set(name!, value);
    else this.cookies.delete(name!);
  }
}
