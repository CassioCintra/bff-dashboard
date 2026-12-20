import { z } from 'zod';

export const listFlagsSchema = z.object({
  service: z.string().optional(),
  env: z.string().optional(),
  q: z.string().optional(),
});

export type ListFlagsDto = z.infer<typeof listFlagsSchema>;
