import { Stack } from './support/stack.js';

describe('Metrics', () => {
  let stack: Stack;

  beforeAll(async () => {
    stack = await Stack.start();
  });

  afterAll(() => stack.stop());

  it('should count the requests by route without a session', async () => {
    const browser = stack.browser();
    await browser.get('/health');
    await browser.get('/api/session');

    const response = await browser.get('/metrics');

    expect(response.status).toBe(200);
    expect(response.text).toContain(
      'nodejs_heap_size_used_bytes{application="bff-dashboard"}',
    );
    expect(response.text).toMatch(
      /http_server_requests_seconds_count\{application="bff-dashboard",method="GET",uri="\/api\/session",status="401"\} 1/,
    );
    expect(response.text).not.toContain('uri="/health"');
  });
});
