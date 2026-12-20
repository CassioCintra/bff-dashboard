import { loadConfiguration } from './configuration.js';

const required = {
  AUTH_CLIENT_SECRET: 'secret',
  SESSION_SECRET: Buffer.alloc(32, 1).toString('base64'),
};

describe('loadConfiguration', () => {
  it('should use secure cookies when the public address is https', () => {
    const address = { PUBLIC_URL: 'https://app.switchboard.io' };
    expect(loadConfiguration({ ...required, ...address }).secureCookies).toBe(
      true,
    );
    expect(loadConfiguration(required).secureCookies).toBe(false);
  });

  it('should trust only the listed proxies when they are configured', () => {
    const listed = { TRUSTED_PROXIES: '10.42.0.0/16, 127.0.0.1' };
    expect(loadConfiguration(required).trustedProxies).toEqual([]);
    expect(
      loadConfiguration({ ...required, ...listed }).trustedProxies,
    ).toEqual(['10.42.0.0/16', '127.0.0.1']);
  });

  it('should refuse to start when a secret is missing', () => {
    expect(() => loadConfiguration({})).toThrow(
      /AUTH_CLIENT_SECRET.*SESSION_SECRET/,
    );
  });

  it('should refuse to start without showing the value when the session secret is short', () => {
    const short = Buffer.from('short').toString('base64');
    const read = () =>
      loadConfiguration({ ...required, SESSION_SECRET: short });
    expect(read).toThrow(/SESSION_SECRET: must hold at least 32 bytes/);
    expect(read).not.toThrow(short);
  });
});
