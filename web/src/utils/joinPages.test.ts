import { describe, expect, it } from 'vitest';

import type { BoardTicket } from './findTicketOf';
import { joinPages } from './joinPages';

const list = (...ids: number[]) => ids.map((id) => ({ id }) as BoardTicket);
const join = (first: number[], others: number[], elsewhere: number[] = []) =>
  joinPages(list(...first), list(...others), list(...first, ...elsewhere)).map(
    ({ id }) => id
  );

describe('joinPages', () => {
  it('puts the next pages after the first one, in the order they came', () => {
    expect(join([9, 3], [9, 3, 5, 1])).toEqual([9, 3, 5, 1]);
    expect(join([], [5, 1])).toEqual([5, 1]);
  });
  it('keeps a ticket that has just left the first page', () => {
    expect(join([10, 9], [9, 3, 5])).toEqual([10, 9, 3, 5]);
  });
  it('shows no ticket twice', () => {
    expect(join([9], [5, 5, 1])).toEqual([9, 5, 1]);
  });
  it('leaves out a ticket that has moved to another step', () => {
    expect(join([9], [9, 5, 1], [5])).toEqual([9, 1]);
  });
});
