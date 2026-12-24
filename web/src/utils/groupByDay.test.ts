import { describe, expect, it } from 'vitest';

import { groupByDay } from './groupByDay';

import type { ChatSummarySchema } from '~shared/contract';

const chat = (id: string, time: string): ChatSummarySchema => ({
  id,
  title: id,
  first: '',
  project: 'D:\\office',
  projectName: 'office',
  startedAt: null,
  lastUsed: new Date(time).getTime(),
});

const CHATS = [
  chat('old', '2026-12-20T10:00'),
  chat('morning', '2026-12-23T08:00'),
  chat('evening', '2026-12-22T20:00'),
  chat('noon', '2026-12-23T12:00'),
];
const group = (limit: number) =>
  groupByDay(CHATS, new Date('2026-12-23T15:00').getTime(), limit).map(
    ({ day, chats }) => [day, ...chats.map(({ id }) => id)]
  );

describe('groupByDay', () => {
  it('puts the newest day and the newest chat first', () => {
    expect(group(10)).toEqual([
      ['Today', 'noon', 'morning'],
      ['Yesterday', 'evening'],
      ['Sunday 20 December', 'old'],
    ]);
  });
  it('stops at the limit', () => {
    expect(group(1)).toEqual([['Today', 'noon']]);
  });
});
