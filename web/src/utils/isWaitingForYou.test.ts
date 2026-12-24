import { describe, expect, it } from 'vitest';

import type { BoardTicket } from './findTicketOf';
import { isWaitingForYou } from './isWaitingForYou';

import type { BoardSchema } from '~shared/board';

const board: Pick<BoardSchema, 'asks' | 'tickets'> = {
  tickets: [
    { id: 1, agent: 'translator', state: 'yours' } as BoardTicket,
    { id: 2, agent: 'backend', state: 'working' } as BoardTicket,
    { id: 3, agent: 'frontend', state: 'working' } as BoardTicket,
  ],
  asks: [
    { ticket: 2, agent: 'backend', ask: { id: 'a', kind: 'plan', plan: '' } },
  ],
};

describe('isWaitingForYou', () => {
  it('is true for a ticket that needs you, and for a question', () => {
    expect(isWaitingForYou('translator', board)).toBe(true);
    expect(isWaitingForYou('backend', board)).toBe(true);
  });
  it('is false while an agent just works, or is free', () => {
    expect(isWaitingForYou('frontend', board)).toBe(false);
    expect(isWaitingForYou('reviewer', board)).toBe(false);
  });
});
