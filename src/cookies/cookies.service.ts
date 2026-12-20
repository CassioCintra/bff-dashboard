import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Configuration } from '../config/configuration.js';

@Injectable()
export class CookiesService {
  readonly csrfName: string;
  private readonly sessionName: string;
  private readonly secure: boolean;

  constructor(config: ConfigService<Configuration, true>) {
    this.secure = config.get('secureCookies', { infer: true });
    const prefix = this.secure ? '__Host-' : '';
    this.sessionName = `${prefix}session`;
    this.csrfName = `${prefix}csrf`;
  }

  options(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.secure,
      sameSite: 'strict',
      path: '/',
    };
  }

  sessionId(request: Request): string | undefined {
    return this.read(request, this.sessionName);
  }

  writeSession(response: Response, id: string): void {
    response.cookie(this.sessionName, id, this.options());
  }

  clearSession(response: Response): void {
    response.clearCookie(this.sessionName, this.options());
    response.clearCookie(this.csrfName, this.options());
  }

  private read(request: Request, name: string): string | undefined {
    const value = (request.cookies as Record<string, unknown>)[name];
    return typeof value === 'string' && value ? value : undefined;
  }
}
