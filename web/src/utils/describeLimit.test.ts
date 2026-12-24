import { describe, expect, it } from 'vitest';

import { describeLimit } from './describeLimit';

import type { LimitSchema } from '~shared/board';

const tell = (
  state: LimitSchema['state'],
  used: number,
  waiting = 0,
  time = '15:00'
) => describeLimit({ used, until: 0, state }, 80, waiting, time);

describe('describeLimit', () => {
  it('warns you before work stops', () => {
    expect(tell('near', 72).more).toBe(
      '72% of your 5-hour limit is used. New work stops at 80%. The limit starts over at 15:00.'
    );
  });
  it('names the day when the limit starts over later', () => {
    expect(tell('near', 72, 0, 'Monday 11:00').more).toContain(
      'The limit starts over on Monday 11:00.'
    );
  });
  it('says that nothing is stuck, and what starts when', () => {
    expect(tell('resting', 86, 3).title).toBe('No new work until 15:00');
    expect(tell('resting', 86, 3).more).toBe(
      'Nothing is stuck. 86% of your 5-hour limit is used. 3 tickets start by themselves from 15:00 on.'
    );
    expect(tell('resting', 86, 1).more).toContain(
      '1 ticket starts by itself from 15:00 on.'
    );
    expect(tell('resting', 86).more).toContain(
      'New tickets start by themselves from 15:00 on.'
    );
    expect(tell('resting', 86).line).toBe(
      'Resting until 15:00. 86% of your 5-hour limit is used.'
    );
  });
  it('says so when Claude itself has stopped', () => {
    expect(tell('full', 100, 2).line).toBe(
      'Your Claude limit is used up. 2 tickets start by themselves from 15:00 on.'
    );
    expect(tell('full', 100, 2, 'Monday 11:00').line).toContain(
      'start by themselves from Monday 11:00 on.'
    );
  });
  it('keeps telling how much is used after you went on', () => {
    expect(tell('past', 86).line).toBe(
      'Going on past your 80%. 86% of your 5-hour limit is used.'
    );
  });
});
