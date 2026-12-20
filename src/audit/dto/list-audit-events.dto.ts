import { z } from 'zod';

export const listAuditEventsSchema = z.object({
  source: z
    .enum(['FLAG_EVENT', 'USER_INVITED', 'WORKSPACE_EVENT', 'TOKEN_REVOKED'])
    .optional(),
  action: z.string().optional(),
  actorId: z.string().optional(),
  resourceId: z.string().optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  page: z.coerce.number().int().min(0).default(0),
  size: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListAuditEventsDto = z.infer<typeof listAuditEventsSchema>;
