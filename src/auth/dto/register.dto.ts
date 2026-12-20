import { z } from 'zod';

const BCRYPT_MAXIMUM_BYTES = 72;

export const registerSchema = z.strictObject({
  username: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9._-]{2,49}$/),
  email: z.email().max(100).toLowerCase(),
  password: z
    .string()
    .min(8)
    .refine((value) => Buffer.byteLength(value) <= BCRYPT_MAXIMUM_BYTES),
  fullName: z.string().trim().min(1).max(200),
});

export type RegisterDto = z.infer<typeof registerSchema>;
