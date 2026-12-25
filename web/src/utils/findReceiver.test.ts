import { describe, expect, it } from 'vitest';

import type { LoadedBoard } from './addTickets';
import { CLAUDE, findReceiver } from './findReceiver';
import type { BoardTicket } from './findTicketOf';

import type { BlockSchema } from '~shared/board';
import { addBlock } from '~shared/routes/addBlock';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

const build = (...blocks: BlockSchema[]) => ({
  steps,
  routes: [
    blocks.reduce(
      (route, block) => addBlock(route, block, steps),
      draftRoute('empty', { steps, routes: [] })
    ),
  ],
});
const backend = { agent: 'backend', step: 'doing' };
const flow = build(backend, { agent: 'translator', step: 'spec' });
const board = (
  ...tickets: Partial<BoardTicket>[]
): Pick<LoadedBoard, 'asks' | 'tickets'> => ({
  tickets: tickets as BoardTicket[],
  asks: [],
});
const working = { id: 3, agent: 'backend', state: 'working' } as const;

describe('findReceiver', () => {
  it('is whoever starts', () => {
    expect(findReceiver(null, board(working), flow)).toBe('translator');
  });
  it('is Claude when no route can be used', () => {
    expect(findReceiver(null, board(), build(backend))).toBe('backend');
    expect(findReceiver(null, board(), build())).toBe(CLAUDE);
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
