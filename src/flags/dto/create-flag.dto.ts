import { z } from 'zod';
import { flagDetails } from './flag-details.js';

export const createFlagSchema = z.strictObject({
  flagName: z.string().trim().min(1),
  serviceName: z.string().trim().min(1),
  environments: z.record(z.string(), z.boolean()).optional(),
  ...flagDetails,
});

export type CreateFlagDto = z.infer<typeof createFlagSchema>;
