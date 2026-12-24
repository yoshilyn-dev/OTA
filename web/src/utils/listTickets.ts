import type { BoardTicket } from './findTicketOf';

import type { StepSchema } from '~shared/board';
import { DONE } from '~shared/steps';

/** A ticket whose step is gone stands in the first column. */
export const listTickets = (
  tickets: BoardTicket[],
  column: string,
  steps: StepSchema[]
): BoardTicket[] => {
  const turn = column === DONE ? -1 : 1;
  const known = new Set([DONE, ...steps.map(({ id }) => id)]);
  return tickets
    .filter(({ step }) => (known.has(step) ? step : steps[0]?.id) === column)
    .toSorted((a, b) => (a.at - b.at || a.id - b.id) * turn);
};
