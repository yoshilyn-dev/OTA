import { describe, expect, it } from 'vitest';

import type { BoardTicket } from './findTicketOf';
import { listTickets } from './listTickets';

import { USUAL_STEPS } from '~shared/steps';

const ticket = (id: number, step: string, at: number) =>
  ({ id, step, at }) as BoardTicket;

describe('listTickets', () => {
  const tickets = [
    ticket(1, 'todo', 30),
    ticket(2, 'todo', 10),
    ticket(3, 'done', 10),
    ticket(4, 'done', 30),
    ticket(5, 'removed', 10),
    ticket(6, 'todo', 10),
  ];
  const list = (column: string) =>
    listTickets(tickets, column, USUAL_STEPS).map(({ id }) => id);

  it('starts with the ticket that came first', () => {
    expect(list('todo')).toEqual([2, 6, 1]);
  });
  it('starts with the one that was finished last', () => {
    expect(list('done')).toEqual([4, 3]);
  });
  it('keeps a ticket whose step is gone in the first column', () => {
    expect(list('spec')).toEqual([5]);
  });
});
