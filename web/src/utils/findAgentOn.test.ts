import { describe, expect, it } from 'vitest';

import { findAgentOn } from './findAgentOn';
import type { BoardTicket } from './findTicketOf';

const ticket = (
  id: number,
  agent: string | null,
  state: BoardTicket['state']
) => ({ id, agent, state }) as BoardTicket;

describe('findAgentOn', () => {
  const tickets = [
    ticket(1, 'backend', 'yours'),
    ticket(2, 'backend', 'working'),
    ticket(3, 'backend', 'working'),
    ticket(4, 'reviewer', 'yours'),
    ticket(5, 'frontend', 'waiting'),
    ticket(6, null, 'waiting'),
  ];
  const listOn = (agent: string) =>
    tickets
      .filter((one) => findAgentOn(one, { tickets }) === agent)
      .map(({ id }) => id);

  it('shows an agent on each ticket it works on', () => {
    expect(listOn('backend')).toEqual([2, 3]);
  });
  it('shows an agent on the ticket that waits for you', () => {
    expect(listOn('reviewer')).toEqual([4]);
  });
  it('shows nobody on a ticket that is not started', () => {
    expect(listOn('frontend')).toEqual([]);
    expect(findAgentOn(ticket(6, null, 'waiting'), { tickets })).toBeNull();
  });
});
