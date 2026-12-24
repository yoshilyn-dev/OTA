import { describe, expect, it } from 'vitest';

import { describeNearLimit } from './describeNearLimit';

const tell = (runCount: number, tokens: number, runsFrom = 0, tokensFrom = 0) =>
  describeNearLimit(
    { runCount, runsFrom, tokens, tokensFrom },
    { mostRuns: 10, mostTokens: 1_000_000 }
  );

describe('describeNearLimit', () => {
  it('is quiet until 80% of a limit', () => {
    expect(tell(7, 799_000)).toBe('');
    expect(tell(8, 0)).toBe('8 of 10 agent runs');
    expect(tell(0, 820_000)).toBe('820k of 1M tokens');
    expect(tell(9, 900_000)).toBe('9 of 10 agent runs, 900k of 1M tokens');
  });
  it('starts over after your yes', () => {
    expect(tell(12, 1_200_000, 10, 1_000_000)).toBe('');
  });
});
