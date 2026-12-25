import { describe, expect, it } from 'vitest';

import { addTickets } from './addTickets';

import type { BoardSchema, BoardTicketSchema } from '~shared/board';

const step = (id: string, ...ids: number[]) => ({
  id,
  count: 40,
  more: true,
  tickets: ids.map((id) => ({ id }) as BoardTicketSchema),
});

describe('addTickets', () => {
  it('puts the first page of every step in one list, in their order', () => {
    const steps = [step('spec', 9, 2), step('doing', 4), step('done')];
    const board = { project: 'shop', steps } as BoardSchema;
    expect(addTickets(board)).toMatchObject({ project: 'shop', steps });
    expect(addTickets(board).tickets.map(({ id }) => id)).toEqual([9, 2, 4]);
  });
});
