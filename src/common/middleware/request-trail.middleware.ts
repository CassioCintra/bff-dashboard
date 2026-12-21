import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  CORRELATOR_HEADER,
  requestContext,
} from '../context/request-context.js';
import { MONITORING_PATHS, routeOf } from '../../metrics/request-metrics.js';
import { endRequestSpan, startRequestSpan } from '../../tracing/tracing.js';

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
  const monitoring = MONITORING_PATHS.has(path);
  const traced = monitoring
    ? undefined
    : startRequestSpan(method, request.headers);
  const context = { correlator, clientAddress, trace: traced };
  requestContext.run(context, () => {
    if (traced) {
      const start = Date.now();
      logger.log(`→ ${method} ${path}`);
      response.on('close', () =>
        requestContext.run(context, () => {
          logger.log(
            `← ${method} ${path} [Status:${response.statusCode} | ${Date.now() - start}ms]`,
          );
          endRequestSpan(traced, method, routeOf(request), response.statusCode);
        }),
      );
    }
    next();
  });
}
