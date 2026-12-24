import { describe, expect, it } from 'vitest';

import type { BoardTicket } from './findTicketOf';
import { listTickets } from './listTickets';

import type { StepSchema } from '~shared/board';

const ticket = (id: number, step: StepSchema, at: number) =>
  ({ id, step, at }) as BoardTicket;

describe('listTickets', () => {
  const tickets = [
    ticket(1, 'todo', 30),
    ticket(2, 'todo', 10),
    ticket(3, 'done', 10),
    ticket(4, 'done', 30),
    ticket(6, 'todo', 10),
  ];
  it('starts with the ticket that came first', () => {
    expect(listTickets(tickets, 'todo').map(({ id }) => id)).toEqual([2, 6, 1]);
  });
  it('starts with the one that was finished last', () => {
    expect(listTickets(tickets, 'done').map(({ id }) => id)).toEqual([4, 3]);
  });
});
