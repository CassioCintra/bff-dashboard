import { z } from 'zod';

export const flagStateSchema = z.strictObject({ enabled: z.boolean() });

export type FlagStateDto = z.infer<typeof flagStateSchema>;
