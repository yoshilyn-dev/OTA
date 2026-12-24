import { describe, expect, it } from 'vitest';

import { type BoardTicket, findTicketOf } from './findTicketOf';

const ticket = (
  id: number,
  agent: string | null,
  state: BoardTicket['state']
) => ({ id, agent, state }) as BoardTicket;

describe('findTicketOf', () => {
  const tickets = [
    ticket(1, 'backend', 'yours'),
    ticket(2, 'backend', 'working'),
    ticket(3, 'frontend', 'waiting'),
    ticket(4, 'reviewer', 'yours'),
  ];
  it('prefers what the agent is working on', () => {
    expect(findTicketOf('backend', { tickets })?.id).toBe(2);
  });
  it('else finds the one that waits for you', () => {
    expect(findTicketOf('reviewer', { tickets })?.id).toBe(4);
  });
  it('leaves a free agent on the floor', () => {
    expect(findTicketOf('frontend', { tickets })).toBeUndefined();
  });
});
