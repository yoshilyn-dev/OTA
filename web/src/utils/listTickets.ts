import type { BoardTicket } from './findTicketOf';

import type { StepSchema } from '~shared/board';

export const listTickets = (
  tickets: BoardTicket[],
  step: StepSchema
): BoardTicket[] => {
  const turn = step === 'done' ? -1 : 1;
  return tickets
    .filter((ticket) => ticket.step === step)
    .toSorted((a, b) => (a.at - b.at || a.id - b.id) * turn);
};
