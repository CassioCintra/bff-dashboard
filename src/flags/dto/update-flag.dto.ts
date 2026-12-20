import { z } from 'zod';
import { flagDetails } from './flag-details.js';

export const updateFlagSchema = z
  .strictObject(flagDetails)
  .refine((changes) => Object.keys(changes).length > 0);

export type UpdateFlagDto = z.infer<typeof updateFlagSchema>;
