import { variables } from '../../test/support/variables.js';
import { configuration } from './configuration.js';

describe('configuration', () => {
  function read(changes: Record<string, string | undefined> = {}) {
    for (const [name, value] of Object.entries({ ...variables, ...changes })) {
      vi.stubEnv(name, value);
    }
    return configuration();
  }

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should use secure cookies when the public address is https', () => {
    const address = { PUBLIC_URL: 'https://app.switchboard.io' };
    expect(read(address).secureCookies).toBe(true);
    expect(read().secureCookies).toBe(false);
  });

  it('should trust only the listed proxies when they are configured', () => {
    const listed = { TRUSTED_PROXIES: '10.42.0.0/16, 127.0.0.1' };
    expect(read().trustedProxies).toEqual([]);
    expect(read(listed).trustedProxies).toEqual(['10.42.0.0/16', '127.0.0.1']);
  });

  it.each(Object.keys(variables))(
    'should refuse to start when %s is missing',
    (name) => {
      expect(() => read({ [name]: undefined })).toThrow(name);
    },
  );

  it('should refuse to start without showing the value when the session secret is short', () => {
    const short = Buffer.from('short').toString('base64');
    const start = () => read({ SESSION_SECRET: short });
    expect(start).toThrow(/SESSION_SECRET: must hold at least 32 bytes/);
    expect(start).not.toThrow(short);
  });
});
