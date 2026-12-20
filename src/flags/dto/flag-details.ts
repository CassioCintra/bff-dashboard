import { z } from 'zod';

export const flagDetails = {
  tags: z.array(z.string().trim().min(1)).optional(),
  owner: z.string().trim().min(1).optional(),
  expiresAt: z.iso.date().optional(),
};
