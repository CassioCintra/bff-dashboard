import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { doubleCsrf, type DoubleCsrfUtilities } from 'csrf-csrf';
import type { Request, Response } from 'express';
import { deriveKey } from '../common/crypto/derive-key.js';
import type { Configuration } from '../config/configuration.js';
import { CookiesService } from '../cookies/cookies.service.js';

@Injectable()
export class CsrfService {
  private readonly csrf: DoubleCsrfUtilities;

  constructor(
    config: ConfigService<Configuration, true>,
    cookies: CookiesService,
  ) {
    const session = config.get('session', { infer: true });
    const secret = deriveKey(session.secret, 'csrf').toString('base64');
    this.csrf = doubleCsrf({
      getSecret: () => secret,
      getSessionIdentifier: (request) => cookies.sessionId(request) ?? '',
      cookieName: cookies.csrfName,
      cookieOptions: cookies.options(),
    });
  }

  issue(request: Request, response: Response): string {
    return this.csrf.generateCsrfToken(request, response);
  }

  isValid(request: Request): boolean {
    return this.csrf.validateRequest(request);
  }
}
