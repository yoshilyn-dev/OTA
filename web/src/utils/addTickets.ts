import type { BoardSchema, BoardTicketSchema } from '~shared/board';

/** `tickets`: the first page of every step, with all that is worked on. */
export type LoadedBoard = BoardSchema & { tickets: BoardTicketSchema[] };

export const addTickets = (board: BoardSchema): LoadedBoard => ({
  ...board,
  tickets: board.steps.flatMap(({ tickets }) => tickets),
});
