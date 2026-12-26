import { describe, expect, it } from 'vitest';

import { findOwnRunning } from './findOwnRunning';

const job = (id: string, more = {}) => ({
  ...{ id, project: 'C:/shop', state: 'running' as const },
  ...more,
});
const commands = ['a', 'b', 'c'].map((id) => ({ id, command: 'npm test' }));
const props = { commands, project: 'C:/shop', shown: undefined };

describe('findOwnRunning', () => {
  it('takes the one you look at, or else the newest', () => {
    const jobs = [job('a'), job('b')];
    expect(findOwnRunning({ ...props, jobs, shown: 'a' })).toBe('a');
    expect(findOwnRunning({ ...props, jobs })).toBe('b');
  });
  it('leaves out what ended, scripts and other projects', () => {
    const jobs = [
      job('a', { state: 'done' }),
      job('b', { project: 'C:/blog' }),
      job('script'),
    ];
    expect(findOwnRunning({ ...props, jobs, shown: 'script' })).toBe(undefined);
  });
});
