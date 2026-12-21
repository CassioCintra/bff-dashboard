import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Stack } from './support/stack.js';

describe('Tracing export', () => {
  const received: { path: string; body: Buffer }[] = [];
  let collector: Server;
  let stack: Stack;

  beforeAll(async () => {
    collector = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        received.push({ path: request.url ?? '', body: Buffer.concat(chunks) });
        response.end();
      });
    });
    await new Promise<void>((resolve) => collector.listen(0, resolve));
    const { port } = collector.address() as AddressInfo;
    stack = await Stack.start({
      TRACING_ENDPOINT: `http://127.0.0.1:${port}/v1/traces`,
    });
  });

  afterAll(() => new Promise((resolve) => collector.close(resolve)));

  it('should start a trace, pass it to the gateway and send the span to the collector', async () => {
    await stack.browser().login();
    const sent = String(stack.gateway.lastHeaders.traceparent);
    await stack.stop();

    expect(sent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    const exported = Buffer.concat(
      received
        .filter(({ path }) => path === '/v1/traces')
        .map(({ body }) => body),
    );
    expect(exported.includes('bff-dashboard')).toBe(true);
    expect(exported.includes('POST /auth/login')).toBe(true);
    const traceId = Buffer.from(sent.split('-')[1], 'hex');
    expect(exported.includes(traceId)).toBe(true);
  });
});
