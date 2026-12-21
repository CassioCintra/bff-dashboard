import {
  type Context,
  propagation,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
} from '@opentelemetry/api';
import { W3CTraceContextPropagator } from '@opentelemetry/core';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import type { IncomingHttpHeaders } from 'node:http';

const SERVICE_NAME = 'bff-dashboard';

let provider: TracerProvider | undefined;

propagation.setGlobalPropagator(new W3CTraceContextPropagator());

export function startTracing(endpoint: string): void {
  if (!endpoint || provider) return;
  provider = new TracerProvider({
    resource: resourceFromAttributes({ 'service.name': SERVICE_NAME }),
    spanProcessors: [
      new BatchSpanProcessor({
        exporter: new OTLPTraceExporter({ url: endpoint }),
      }),
    ],
  });
  trace.setGlobalTracerProvider(provider);
}

export async function stopTracing(): Promise<void> {
  await provider?.shutdown();
}

export function startRequestSpan(
  method: string,
  headers: IncomingHttpHeaders,
): Context {
  const parent = propagation.extract(ROOT_CONTEXT, headers);
  const span = trace
    .getTracer(SERVICE_NAME)
    .startSpan(
      method,
      { kind: SpanKind.SERVER, attributes: { 'http.request.method': method } },
      parent,
    );
  return trace.setSpan(parent, span);
}

export function endRequestSpan(
  traced: Context,
  method: string,
  route: string,
  status: number,
): void {
  const span = trace.getSpan(traced);
  if (!span) return;
  span.updateName(route === 'UNKNOWN' ? method : `${method} ${route}`);
  span.setAttribute('http.route', route);
  span.setAttribute('http.response.status_code', status);
  if (status >= 500) span.setStatus({ code: SpanStatusCode.ERROR });
  span.end();
}

export function traceIdOf(traced: Context | undefined): string {
  const context = traced && trace.getSpanContext(traced);
  return context && trace.isSpanContextValid(context) ? context.traceId : '';
}

export function traceHeaders(
  traced: Context | undefined,
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (traced) propagation.inject(traced, headers);
  return headers;
}
