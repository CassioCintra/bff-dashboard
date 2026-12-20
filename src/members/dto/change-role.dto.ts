import { z } from 'zod';
import { workspaceRoleSchema } from '../../workspaces/workspace-role.js';

export const changeRoleSchema = z.strictObject({ role: workspaceRoleSchema });

export type ChangeRoleDto = z.infer<typeof changeRoleSchema>;
