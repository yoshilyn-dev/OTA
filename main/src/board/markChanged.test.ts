import { describe, expect, it } from 'vitest';

import { newTicket } from './flow';
import { markChanged } from './markChanged';
import type { SavedTicket } from './savedBoard';

const old = newTicket(1, 'A file', {
  ...{ route: 'feature', step: 'doing', changedAt: 5 },
  checks: [{ text: 'Works', state: 'open' }],
});
const mark = (part: Partial<SavedTicket>) =>
  markChanged([old], [{ ...old, ...part }], 9)[0]?.changedAt;

describe('markChanged', () => {
  it.each([
    [{ step: 'review' }],
    [{ state: 'yours' }],
    [{ need: 'go' }],
    [{ problem: 'No md file.' }],
    [{ title: 'Another file' }],
    [{ checks: [{ text: 'Works', state: 'passed' }] }],
  ] satisfies [Partial<SavedTicket>][])('marks a ticket with %o', (part) => {
    expect(mark(part)).toBe(9);
  });
  it('leaves the time when nothing you can see has changed', () => {
    const checks = structuredClone(old.checks);
    expect(mark({ checks, tokens: 7, note: 'Hi', agent: 'ann' })).toBe(5);
    const all = [old];
    expect(markChanged(all, all, 9)).toBe(all);
  });
  it('marks a new ticket, also one that was split off', () => {
    const [first, second] = markChanged([old], [old, { ...old, id: 2 }], 9);
    expect(first).toBe(old);
    expect(second?.changedAt).toBe(9);
  });
});
