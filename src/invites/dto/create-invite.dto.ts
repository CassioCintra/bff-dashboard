import { z } from 'zod';
import { workspaceRoleSchema } from '../../workspaces/workspace-role.js';

export const createInviteSchema = z.strictObject({
  email: z.email().max(255),
  role: workspaceRoleSchema,
});

export type CreateInviteDto = z.infer<typeof createInviteSchema>;
