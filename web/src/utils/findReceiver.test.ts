import { describe, expect, it } from 'vitest';

import { CLAUDE, findReceiver } from './findReceiver';
import type { BoardTicket } from './findTicketOf';

import type { BoardSchema, FlowSchema } from '~shared/board';

const flow: Pick<FlowSchema, 'places'> = {
  places: [
    { agent: 'backend', step: 'doing' },
    { agent: 'translator', step: 'spec' },
  ],
};
const board = (
  ...tickets: Partial<BoardTicket>[]
): Pick<BoardSchema, 'asks' | 'tickets'> => ({
  tickets: tickets as BoardTicket[],
  asks: [],
});
const working = { id: 3, agent: 'backend', state: 'working' } as const;

describe('findReceiver', () => {
  it('is whoever writes the spec', () => {
    expect(findReceiver(null, board(working), flow)).toBe('translator');
  });
  it('is the first step with somebody when nobody writes specs', () => {
    const builders = { places: flow.places.slice(0, 1) };
    expect(findReceiver(null, board(), builders)).toBe('backend');
    expect(findReceiver(null, board(), { places: [] })).toBe(CLAUDE);
  });
  it('is the agent that waits for you', () => {
    const waiting = board({ ...working, state: 'yours' });
    expect(findReceiver(null, waiting, flow)).toBe('backend');
  });
  it('follows what you clicked', () => {
    const now = board(working, { id: 4, agent: 'backend', state: 'waiting' });
    expect(findReceiver({ kind: 'agent', name: 'backend' }, now, flow)).toBe(
      'backend'
    );
    expect(findReceiver({ kind: 'ticket', id: 3 }, now, flow)).toBe('backend');
    expect(findReceiver({ kind: 'ticket', id: 4 }, now, flow)).toBe(
      'translator'
    );
  });
});
