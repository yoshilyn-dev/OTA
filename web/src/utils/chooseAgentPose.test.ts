import { describe, expect, it } from 'vitest';

import { chooseAgentPose } from './chooseAgentPose';
import type { BoardTicket } from './findTicketOf';

import type { BoardSchema } from '~shared/board';

const NOW = 1_000_000;
const board: Omit<BoardSchema, 'project'> = {
  tickets: [
    { id: 1, agent: 'translator', state: 'yours' } as BoardTicket,
    { id: 2, agent: 'backend', state: 'working' } as BoardTicket,
  ],
  asks: [],
  said: [
    { id: 'a', at: 0, from: 'you', to: 'frontend', ticket: null, text: '' },
    { id: 'b', at: NOW, from: 'x', to: 'reviewer', ticket: null, text: '' },
  ],
  paused: false,
  copies: true,
  limit: null,
};
const pose = (agent: string, changes = {}) =>
  chooseAgentPose(agent, { ...board, ...changes }, NOW + 1000);

describe('chooseAgentPose', () => {
  it('shows who waits for you and who works', () => {
    expect(pose('translator')).toBe('ask');
    expect(pose('backend')).toBe('work');
  });
  it('lets a free agent fall asleep after a while', () => {
    expect(pose('reviewer')).toBe('idle');
    expect(pose('frontend')).toBe('sleep');
    expect(pose('nobody-spoke-to-it')).toBe('sleep');
  });
  it('sends free agents to sleep when nothing new starts', () => {
    expect(pose('reviewer', { paused: true })).toBe('sleep');
    const limit = { used: 84, until: 0, state: 'resting' };
    expect(pose('reviewer', { limit })).toBe('sleep');
    expect(pose('reviewer', { limit: { ...limit, state: 'past' } })).toBe(
      'idle'
    );
    expect(pose('backend', { paused: true })).toBe('work');
  });
});
