import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Configuration } from '../config/configuration.js';
import { CsrfService } from './csrf.service.js';
import { SKIP_CSRF } from './skip-csrf.decorator.js';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly logger = new Logger(CsrfGuard.name);
  private readonly ownOrigin: string;

  constructor(
    private readonly reflector: Reflector,
    private readonly csrf: CsrfService,
    config: ConfigService<Configuration, true>,
  ) {
    this.ownOrigin = new URL(config.get('publicUrl', { infer: true })).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.includes(request.method)) return true;

    const origin = request.get('Origin');
    if (origin !== undefined && origin !== this.ownOrigin) {
      this.logger.warn(`Request from another site [uri=${request.path}]`);
      throw new ForbiddenException('The request came from another site.');
    }
    const handler = context.getHandler();
    if (this.reflector.get<boolean>(SKIP_CSRF, handler)) return true;
    if (this.csrf.isValid(request)) return true;
    this.logger.warn(
      `Request without a valid CSRF token [uri=${request.path}]`,
    );
    throw new ForbiddenException('The CSRF token is missing or invalid.');
  }
}
