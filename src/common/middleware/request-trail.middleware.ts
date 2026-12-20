import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  CORRELATOR_HEADER,
  requestContext,
} from '../context/request-context.js';

const HEALTH_CHECK_PATH = '/health';
const ACCEPTED_CORRELATOR = /^[\w-]{1,64}$/;

const logger = new Logger('RequestTrail');

export function requestTrail(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const { method, path } = request;
  const received = request.get(CORRELATOR_HEADER) ?? '';
  const correlator = ACCEPTED_CORRELATOR.test(received)
    ? received
    : randomUUID();
  response.setHeader(CORRELATOR_HEADER, correlator);
  const clientAddress = (request.ip ?? '').replace('::ffff:', '');
  const context = { correlator, clientAddress };
  requestContext.run(context, () => {
    if (path !== HEALTH_CHECK_PATH) {
      const start = Date.now();
      logger.log(`→ ${method} ${path}`);
      response.on('close', () =>
        requestContext.run(context, () =>
          logger.log(
            `← ${method} ${path} [Status:${response.statusCode} | ${Date.now() - start}ms]`,
          ),
        ),
      );
    }
    next();
  });
}
