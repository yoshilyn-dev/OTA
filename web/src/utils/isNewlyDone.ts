import type { TicketSchema } from '~shared/board';

type Tickets = Pick<TicketSchema, 'id' | 'step'>[];

export const isNewlyDone = (before: Tickets, now: Tickets): boolean =>
  before.some(
    (was) =>
      was.step !== 'done' &&
      now.some(({ id, step }) => id === was.id && step === 'done')
  );
