import { describe, expect, it } from 'vitest';

import { addUpTokens } from './addUpTokens';
import type { Spent } from './readTokens';

const NOW = new Date(2026, 11, 25, 15).getTime();
const spend = (id: string, tokens: number, rest: Partial<Spent> = {}) => ({
  id,
  tokens,
  time: NOW,
  cwd: 'D:\\shop',
  model: 'claude-opus-5-5',
  ...rest,
});
const addUp = (...spent: Spent[]) => addUpTokens(spent, NOW, (cwd) => cwd);

describe('addUpTokens', () => {
  it('lists 30 days, today last, also the empty ones', () => {
    const { days, models } = addUp();
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({ day: '2026-11-26', tokens: 0, projects: {} });
    expect(days.at(-1)?.day).toBe('2026-12-25');
    expect(models).toEqual([]);
  });

  it('counts a message id once, with its highest number', () => {
    const { days, models } = addUp(
      spend('a', 100),
      spend('a', 250),
      spend('a', 100, { cwd: 'D:\\copy' }),
      spend('b', 30)
    );
    expect(days.at(-1)).toEqual({
      day: '2026-12-25',
      tokens: 280,
      projects: { 'D:\\shop': 280 },
    });
    expect(models).toEqual([{ model: 'claude-opus-5-5', tokens: 280 }]);
  });

  it('puts each message on its own day and project', () => {
    const lateYesterday = new Date(2026, 11, 24, 23, 59).getTime();
    const { days } = addUp(
      spend('a', 1, { time: lateYesterday }),
      spend('b', 2),
      spend('c', 4, { cwd: 'D:\\blog' })
    );
    expect(days.at(-2)?.projects).toEqual({ 'D:\\shop': 1 });
    expect(days.at(-1)?.projects).toEqual({ 'D:\\shop': 2, 'D:\\blog': 4 });
  });

  it('leaves out what is older, in the days and in the models', () => {
    const { days, models } = addUp(
      spend('a', 5, { time: new Date(2026, 10, 25, 23).getTime() }),
      spend('b', 7, { time: new Date(2026, 10, 26, 0, 1).getTime() })
    );
    expect(days[0]?.tokens).toBe(7);
    expect(models).toEqual([{ model: 'claude-opus-5-5', tokens: 7 }]);
  });

  it('puts the biggest model first and leaves out one that used nothing', () => {
    const { models } = addUp(
      spend('a', 5, { model: 'small' }),
      spend('b', 9, { model: 'big' }),
      spend('c', 0, { model: '<synthetic>' })
    );
    expect(models.map(({ model }) => model)).toEqual(['big', 'small']);
  });
});
