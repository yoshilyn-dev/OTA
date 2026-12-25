import type { BoardTicket } from './findTicketOf';

/**
 * The first page comes with the board, and the others a moment later. So a
 * ticket that has just moved can be in both.
 */
export const joinPages = (
  first: BoardTicket[],
  others: BoardTicket[],
  onBoard: BoardTicket[]
): BoardTicket[] => {
  const known = new Set(onBoard.map(({ id }) => id));
  const rest = new Map(
    others.filter(({ id }) => !known.has(id)).map((each) => [each.id, each])
  );
  return [...first, ...rest.values()];
};
