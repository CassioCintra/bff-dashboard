import { z } from 'zod';

export const inviteTokenSchema = z.strictObject({
  token: z.uuid(),
});

export type InviteTokenDto = z.infer<typeof inviteTokenSchema>;
