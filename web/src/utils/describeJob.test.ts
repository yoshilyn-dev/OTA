import { describe, expect, it } from 'vitest';

import { describeJob } from './describeJob';

const startedAt = new Date(2026, 11, 25, 9, 5).getTime();
const took = (seconds: number) => ({
  startedAt,
  endedAt: startedAt + seconds * 1000,
  code: null,
});

describe('describeJob', () => {
  it('says since when it runs', () => {
    const job = { state: 'running', code: null, startedAt } as const;
    expect(describeJob({ ...job, endedAt: null })).toBe('Running since 09:05');
  });
  it('says how it ended, and how long it took', () => {
    expect(describeJob({ ...took(0.2), state: 'done' })).toBe('Done after 1 s');
    expect(describeJob({ ...took(4), state: 'failed', code: 2 })).toBe(
      'Failed with code 2 after 4 s'
    );
    expect(describeJob({ ...took(59.8), state: 'failed' })).toBe(
      'Failed after 1 min'
    );
    expect(describeJob({ ...took(3900), state: 'stopped' })).toBe(
      'Stopped after 1 h 5 min'
    );
  });
});
