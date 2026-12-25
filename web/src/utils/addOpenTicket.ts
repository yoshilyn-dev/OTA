import type { LoadedBoard } from './addTickets';
import type { BoardTicket } from './findTicketOf';

/** The ticket you opened can be on a page that is not loaded. */
export const addOpenTicket = (
  board: LoadedBoard,
  ticket: BoardTicket | null | undefined
): LoadedBoard =>
  !ticket || board.tickets.some(({ id }) => id === ticket.id)
    ? board
    : { ...board, tickets: [...board.tickets, ticket] };
