import { describe, expect, it } from 'vitest';

import type { BoardTicket } from './findTicketOf';
import { listRequest } from './listRequest';

import type { StepSchema } from '~shared/board';

const ticket = (id: number, request: number, step: StepSchema) =>
  ({ id, request, step }) as BoardTicket;

describe('listRequest', () => {
  const tickets = [
    ticket(13, 12, 'todo'),
    ticket(15, 15, 'spec'),
    ticket(12, 12, 'review'),
    ticket(14, 12, 'done'),
  ];
  it('lists what is left of a request, in order', () => {
    expect(listRequest(tickets, 12).map(({ id }) => id)).toEqual([12, 13]);
  });
  it('finds nothing for a request that is gone', () => {
    expect(listRequest(tickets, 9)).toEqual([]);
  });
});
