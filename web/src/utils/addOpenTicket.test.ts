import { describe, expect, it } from 'vitest';

import { addOpenTicket } from './addOpenTicket';
import type { LoadedBoard } from './addTickets';
import type { BoardTicket } from './findTicketOf';

const ticket = (id: number) => ({ id }) as BoardTicket;
const board = { tickets: [ticket(1), ticket(2)] } as LoadedBoard;

describe('addOpenTicket', () => {
  it('adds a ticket from a page that is not loaded', () => {
    const ids = addOpenTicket(board, ticket(70)).tickets.map(({ id }) => id);
    expect(ids).toEqual([1, 2, 70]);
  });
  it('changes nothing when it is there already, or gone, or not known', () => {
    expect(addOpenTicket(board, ticket(2))).toBe(board);
    expect(addOpenTicket(board, null)).toBe(board);
    expect(addOpenTicket(board, undefined)).toBe(board);
  });
});
