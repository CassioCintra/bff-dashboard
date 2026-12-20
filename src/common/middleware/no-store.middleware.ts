import type { NextFunction, Request, Response } from 'express';

const PRIVATE_PATHS = /^\/(api|auth)\//i;

export function noStore(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (PRIVATE_PATHS.test(request.path)) {
    response.setHeader('Cache-Control', 'no-store');
  }
  next();
}
