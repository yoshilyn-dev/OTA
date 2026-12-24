import { describe, expect, it } from 'vitest';

import { describeNeed } from './describeNeed';

const asks = [
  {
    ticket: 2,
    agent: 'backend',
    ask: { id: 'a', kind: 'plan' as const, plan: '' },
  },
];

describe('describeNeed', () => {
  it('names what the ticket waits for', () => {
    const yours = { id: 1, state: 'yours' as const };
    expect(describeNeed({ ...yours, need: 'go' }, [])).toBe(
      'Needs your answer'
    );
    expect(describeNeed({ ...yours, need: 'rounds' }, [])).toBe(
      'Needs your answer'
    );
    expect(describeNeed({ ...yours, need: 'limit' }, [])).toBe(
      'Needs your answer'
    );
    expect(describeNeed({ ...yours, need: 'stuck' }, [])).toBe('Got stuck');
    expect(describeNeed({ ...yours, need: 'merge' }, [])).toBe(
      'Ready to merge'
    );
  });
  it('counts a question from a working agent', () => {
    const ticket = { id: 2, state: 'working' as const, need: null };
    expect(describeNeed(ticket, asks)).toBe('Needs your answer');
    expect(describeNeed({ ...ticket, id: 3 }, asks)).toBe('');
  });
});
