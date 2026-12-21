import type { NextFunction, Request, Response } from 'express';
import { collectDefaultMetrics, Histogram, Registry } from 'prom-client';

export const MONITORING_PATHS = new Set(['/health', '/metrics']);

export const registry = new Registry();
registry.setDefaultLabels({ application: 'bff-dashboard' });
collectDefaultMetrics({ register: registry });

const requests = new Histogram({
  name: 'http_server_requests_seconds',
  help: 'Duration of the HTTP requests answered by the BFF.',
  labelNames: ['method', 'uri', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
});

export function requestMetrics(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (MONITORING_PATHS.has(request.path)) return next();
  const stop = requests.startTimer();
  response.on('close', () =>
    stop({
      method: request.method,
      uri: routeOf(request),
      status: String(response.statusCode),
    }),
  );
  next();
}

export function routeOf(request: Request): string {
  const route = request.route as { path?: unknown } | undefined;
  return typeof route?.path === 'string'
    ? `${request.baseUrl}${route.path}`
    : 'UNKNOWN';
}
