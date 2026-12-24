import { describe, expect, it } from 'vitest';

import { chooseRequest } from './chooseRequest';
import { CLAUDE } from './findReceiver';
import type { BoardTicket } from './findTicketOf';

import type { BoardSchema, FlowSchema } from '~shared/board';
import { addBlock } from '~shared/routes/addBlock';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

const blocks = [
  { agent: 'translator', step: 'spec' },
  { agent: 'backend', step: 'doing' },
];
const flow: Pick<FlowSchema, 'routes' | 'steps'> = {
  steps,
  routes: [
    blocks.reduce(
      (route, block) => addBlock(route, block, steps),
      draftRoute('empty', { steps, routes: [] })
    ),
  ],
};
const board = (
  agent: string,
  state: BoardTicket['state'],
  asks: BoardSchema['asks'] = []
) => ({ tickets: [{ id: 7, agent, state } as BoardTicket], asks });
const message = { kind: 'message', ticket: 7 };

describe('chooseRequest', () => {
  it('makes a ticket of what whoever starts gets, also while it works', () => {
    const free = board('backend', 'working');
    const busy = board('translator', 'working');
    expect(chooseRequest('translator', null, free, flow).kind).toBe('ticket');
    expect(chooseRequest('translator', null, busy, flow).kind).toBe('ticket');
  });
  it('answers whoever starts when it waits for you', () => {
    const waiting = board('translator', 'yours');
    expect(chooseRequest('translator', null, waiting, flow)).toEqual(message);
    const asking = board('translator', 'working', [
      {
        ticket: 7,
        agent: 'translator',
        ask: { id: 'a', kind: 'plan', plan: '' },
      },
    ]);
    expect(chooseRequest('translator', null, asking, flow)).toEqual(message);
  });
  it('talks about the ticket you opened', () => {
    const busy = board('translator', 'working');
    const selected = { kind: 'ticket', id: 7 } as const;
    expect(chooseRequest('translator', selected, busy, flow)).toEqual(message);
  });
  it('messages the ticket of an agent that is on one', () => {
    for (const state of ['working', 'yours'] as const) {
      const now = board('backend', state);
      expect(chooseRequest('backend', null, now, flow)).toEqual(message);
    }
  });
  it('opens a chat with a free agent and with Claude', () => {
    const now = board('backend', 'waiting');
    expect(chooseRequest('backend', null, now, flow).kind).toBe('chat');
    expect(chooseRequest(CLAUDE, null, now, flow).kind).toBe('chat');
  });
});
