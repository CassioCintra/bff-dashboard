import { z } from 'zod';

export const createWorkspaceSchema = z.strictObject({
  name: z.string().trim().min(1).max(255),
  slug: z.string().trim().min(1).max(255),
});

export type CreateWorkspaceDto = z.infer<typeof createWorkspaceSchema>;
