import { z } from 'zod';

import { saidSchema, ticketSchema } from '~shared/board';

const savedTicketSchema = ticketSchema.extend({
  note: z.string(),
  builder: z.string().nullable(),
  cut: ticketSchema.shape.step.nullable().default(null),
});
export type SavedTicket = z.infer<typeof savedTicketSchema>;

export const savedBoardSchema = z.object({
  project: z.string(),
  nextId: z.number().int().positive(),
  paused: z.boolean(),
  tickets: z.array(savedTicketSchema),
  said: z.array(saidSchema),
  requests: z.record(
    z.string(),
    z.object({ spec: z.string(), commit: z.string() })
  ),
});
export type SavedBoard = z.infer<typeof savedBoardSchema>;
