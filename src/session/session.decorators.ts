import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Session } from './session.types.js';

export const IS_PUBLIC = 'isPublic';

export type AuthenticatedRequest = Request & { session: Session };

export const Public = () => SetMetadata(IS_PUBLIC, true);

export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().session,
);
