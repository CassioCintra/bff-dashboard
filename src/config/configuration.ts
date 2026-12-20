import { z } from 'zod';

const MINIMUM_SECRET_BYTES = 32;

const splitList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const schema = z
  .object({
    PORT: z.coerce.number().int().min(0).default(3000),
    PUBLIC_URL: z.url().default('http://localhost:3000'),
    GATEWAY_URL: z.url().default('http://localhost:8090'),
    AUTH_ISSUER_URI: z.url().default('http://ms-auth:9000'),
    AUTH_CLIENT_ID: z.string().min(1).default('bff-dashboard'),
    AUTH_CLIENT_SECRET: z.string().min(1),
    REDIS_URL: z.url().default('redis://localhost:6379'),
    SESSION_SECRET: z
      .base64()
      .refine(
        (value) => Buffer.from(value, 'base64').length >= MINIMUM_SECRET_BYTES,
        `must hold at least ${MINIMUM_SECRET_BYTES} bytes in base64`,
      ),
    SESSION_IDLE_SECONDS: z.coerce.number().int().positive().default(1800),
    SESSION_LIFETIME_SECONDS: z.coerce.number().int().positive().default(43200),
    LOGIN_MAXIMUM_FAILURES: z.coerce.number().int().positive().default(5),
    LOGIN_BLOCK_SECONDS: z.coerce.number().int().positive().default(60),
    TRUSTED_PROXIES: z.string().default('').transform(splitList),
  })
  .transform((values) => ({
    port: values.PORT,
    publicUrl: values.PUBLIC_URL,
    secureCookies: new URL(values.PUBLIC_URL).protocol === 'https:',
    gatewayUrl: values.GATEWAY_URL,
    redisUrl: values.REDIS_URL,
    auth: {
      issuer: values.AUTH_ISSUER_URI,
      clientId: values.AUTH_CLIENT_ID,
      clientSecret: values.AUTH_CLIENT_SECRET,
    },
    trustedProxies: values.TRUSTED_PROXIES,
    login: {
      maximumFailures: values.LOGIN_MAXIMUM_FAILURES,
      blockMillis: values.LOGIN_BLOCK_SECONDS * 1000,
    },
    session: {
      secret: Buffer.from(values.SESSION_SECRET, 'base64'),
      idleMillis: values.SESSION_IDLE_SECONDS * 1000,
      lifetimeMillis: values.SESSION_LIFETIME_SECONDS * 1000,
    },
  }));

export type Configuration = z.infer<typeof schema>;

export function loadConfiguration(
  variables: Record<string, string | undefined>,
): Configuration {
  const result = schema.safeParse(variables);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid configuration [${problems}]`);
  }
  return result.data;
}
