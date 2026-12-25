import { z } from 'zod';

import { saidSchema, ticketSchema } from '~shared/board';
import { DONE } from '~shared/steps';

const ticketNowSchema = ticketSchema.extend({
  note: z.string(),
  cut: z.string().nullable().default(null),
  /** What a review found so far, by the place of the check from 1. */
  marks: z.record(z.string(), z.boolean()).default({}),
  /** How often it was sent back along each wire. */
  sent: z.record(z.string(), z.number()).default({}),
  /** A check sent it back, and it was not built again since. */
  isBack: z.boolean().default(false),
  /** What the changes looked like when it was sent back. Empty: not known. */
  before: z.string().default(''),
  /** Whether anything was edited or run since then. */
  hasActed: z.boolean().default(false),
  /** You said yes to the step it is on. A commit does not start without. */
  isAllowed: z.boolean().default(false),
  /** Whoever picks from its swarm works on this one meanwhile. */
  isPicking: z.boolean().default(false),
  /** When you could last see something new about it. */
  changedAt: z.number().optional(),
});

/** Before there were routes, a ticket only knew the name of its builder. */
const upgrade = (saved: unknown) => {
  const old = z
    .looseObject({ builder: z.string().nullable(), step: z.string() })
    .safeParse(saved).data;
  if (!old) return saved;
  const isOver =
    old.step === 'review' && (old.state === 'ready' || old.need === 'merge');
  const block = old.builder && `doing/${old.builder}`;
  // A planned ticket has no work yet, only somebody who will build it.
  const isPlanned = old.step === 'spec' || old.step === 'todo';
  return {
    ...old,
    route: 'feature',
    home: isPlanned ? null : block,
    next: isOver ? DONE : isPlanned ? block : null,
  };
};
const savedTicketSchema = z.preprocess(
  upgrade,
  ticketNowSchema.transform(({ changedAt, ...ticket }) => ({
    ...ticket,
    changedAt: changedAt ?? ticket.at,
  }))
);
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
