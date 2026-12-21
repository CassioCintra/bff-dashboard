import { Stack } from './support/stack.js';

const TRACE_ID = '4bf92f3577b34da6a3ce929d0e0e4736';
const TRACEPARENT = `00-${TRACE_ID}-00f067aa0ba902b7-01`;

describe('Tracing', () => {
  let stack: Stack;

  beforeAll(async () => {
    stack = await Stack.start();
  });

  afterAll(() => stack.stop());

  it('should keep the trace of the caller up to the gateway and in the logs', async () => {
    const written: string[] = [];
    const spy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array) => {
        written.push(String(chunk));
        return true;
      });
    try {
      await stack.browser().login(undefined, { traceparent: TRACEPARENT });
    } finally {
      spy.mockRestore();
    }

    expect(stack.gateway.lastHeaders.traceparent).toMatch(
      new RegExp(`^00-${TRACE_ID}-[0-9a-f]{16}-01$`),
    );
    expect(written.join('')).toContain(
      `[${TRACE_ID}] INFO  RequestTrail - ← POST /auth/login`,
    );
  });

  it('should not invent a trace when nobody traces', async () => {
    await stack.browser().login();

    expect(stack.gateway.lastHeaders.traceparent).toBeUndefined();
  });
});
