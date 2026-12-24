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
  it('leaves newer tickets as they are', () => {
    const now = { home: 'fix/ann', next: 'check/bob', route: 'quick' };
    expect(read(now)).toMatchObject(now);
  });
});
