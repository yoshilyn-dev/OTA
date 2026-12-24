import type { BoardTicket } from './findTicketOf';

export const listRequest = (
  tickets: BoardTicket[],
  request: number
): BoardTicket[] =>
  tickets
    .filter((ticket) => ticket.request === request && ticket.step !== 'done')
    .toSorted((a, b) => a.id - b.id);
