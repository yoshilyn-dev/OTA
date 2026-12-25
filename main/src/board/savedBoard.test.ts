import { describe, expect, it } from 'vitest';

import { savedBoardSchema } from './savedBoard';

const ticket = {
  ...{ id: 1, request: 1, title: 'A', step: 'review', state: 'ready' },
  ...{ need: null, problem: '', agent: 'reviewer', wish: 'a', brief: '' },
  ...{ checks: [], rounds: 1, after: [], runs: [], at: 0, note: '' },
};
const read = (more: object) =>
  savedBoardSchema.parse({
    ...{ project: 'x', nextId: 2, paused: false, said: [], requests: {} },
    tickets: [{ ...ticket, ...more }],
  }).tickets[0];

describe('savedBoardSchema', () => {
  it('knows where older tickets were on their way to', () => {
    expect(read({ builder: 'backend' })).toMatchObject({
      ...{ home: 'doing/backend', next: 'done', route: 'feature' },
      ...{ runCount: 0, tokens: 0, sent: {}, isBack: false },
    });
    const early = { step: 'spec', state: 'waiting', builder: null };
    expect(read(early)).toMatchObject({ home: null, next: null });
  });
  it('keeps who was going to build a planned ticket', () => {
    const planned = { step: 'todo', state: 'ready', builder: 'frontend' };
    expect(read(planned)).toMatchObject({ home: null, next: 'doing/frontend' });
  });
  it('leaves the model and effort to the agents on older tickets', () => {
    const own = { model: null, effort: null };
    expect(read({ builder: 'backend' })).toMatchObject(own);
    expect(read({})).toMatchObject(own);
  });
  it('takes an older ticket as changed when it came to its step', () => {
    expect(read({ at: 5 })?.changedAt).toBe(5);
    expect(read({ at: 5, builder: 'backend' })?.changedAt).toBe(5);
    expect(read({ at: 5, changedAt: 9 })?.changedAt).toBe(9);
  });
  it('leaves newer tickets as they are', () => {
    const now = { home: 'fix/ann', next: 'check/bob', route: 'quick' };
    expect(read(now)).toMatchObject(now);
  });
});
