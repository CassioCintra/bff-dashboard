import { z } from 'zod';

export const createApplicationSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
});

export type CreateApplicationDto = z.infer<typeof createApplicationSchema>;
