import { z } from 'zod';

const MINIMUM_SECRET_BYTES = 32;

const splitList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const schema = z
  .object({
    PORT: z.coerce.number().int().positive(),
    PUBLIC_URL: z.url(),
    GATEWAY_URL: z.url(),
    AUTH_ISSUER_URI: z.url(),
    AUTH_CLIENT_ID: z.string().min(1),
    AUTH_CLIENT_SECRET: z.string().min(1),
    REDIS_URL: z.url(),
    SESSION_SECRET: z
      .base64()
      .refine(
        (value) => Buffer.from(value, 'base64').length >= MINIMUM_SECRET_BYTES,
        `must hold at least ${MINIMUM_SECRET_BYTES} bytes in base64`,
      ),
    SESSION_IDLE_SECONDS: z.coerce.number().int().positive(),
    SESSION_LIFETIME_SECONDS: z.coerce.number().int().positive(),
    LOGIN_MAXIMUM_FAILURES: z.coerce.number().int().positive(),
    LOGIN_BLOCK_SECONDS: z.coerce.number().int().positive(),
    TRUSTED_PROXIES: z.string().transform(splitList),
    TRACING_ENDPOINT: z.union([z.literal(''), z.url()]),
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
    tracingEndpoint: values.TRACING_ENDPOINT,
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

export function configuration(): Configuration {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid configuration [${problems}]`);
  }
  return result.data;
}
