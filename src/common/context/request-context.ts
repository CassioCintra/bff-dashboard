import { AsyncLocalStorage } from 'node:async_hooks';
import type { Context } from '@opentelemetry/api';
import { traceHeaders } from '../../tracing/tracing.js';

export const CORRELATOR_HEADER = 'X-Correlator';
export const FORWARDED_CLIENT_HEADER = 'X-Forwarded-For';

export interface RequestContext {
  correlator: string;
  clientAddress: string;
  trace?: Context;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run: <T>(context: RequestContext, action: () => T): T =>
    storage.run(context, action),
  current: (): RequestContext | undefined => storage.getStore(),
};

export function contextHeaders(): Record<string, string> {
  const context = requestContext.current();
  if (!context) return {};
  return {
    [CORRELATOR_HEADER]: context.correlator,
    [FORWARDED_CLIENT_HEADER]: context.clientAddress,
    ...traceHeaders(context.trace),
  };
}
