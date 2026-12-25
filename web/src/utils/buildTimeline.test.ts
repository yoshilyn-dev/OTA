import { describe, expect, it } from 'vitest';

import { buildTimeline, type TimelineItem } from './buildTimeline';

import type { SaidSchema } from '~shared/board';
import type { SpokenSchema } from '~shared/contract';

const DONE_AT = 1000;

const run = (agent: string, step: string, chatId = agent) => ({
  agent,
  step,
  chatId,
});
const say = (
  at: number,
  from: string,
  to: string | null,
  ticket: number | null = 7
): SaidSchema => ({ id: `s${at}`, at, from, to, ticket, text: '' });
const chat = (chatId: string, ...times: number[]): SpokenSchema => ({
  chatId,
  missing: false,
  lines: times.map((at) => ({ id: `${at}`, at, text: `${chatId} at ${at}` })),
});
const gone = (chatId: string): SpokenSchema => ({
  chatId,
  missing: true,
  lines: [],
});

const describeItem = (item: TimelineItem) => {
  if (item.kind === 'chat') return `${item.agent} ${item.at}`;
  if (item.kind === 'move') return `[${item.from} to ${item.to}]`;
  return `${item.said.from}>${item.said.to} ${item.at}`;
};
const build = (
  runs: ReturnType<typeof run>[],
  said: SaidSchema[],
  chats: SpokenSchema[]
) => {
  const ticket = { id: 7, runs, at: DONE_AT };
  const { items, notices } = buildTimeline({ ticket, said, chats });
  return { items, notices, order: items.map(describeItem) };
};

describe('buildTimeline', () => {
  it('puts chats, messages and moves in the order of time', () => {
    const { items, order, notices } = build(
      [run('ann', 'spec'), run('ben', 'doing'), run('cat', 'review')],
      [
        say(10, 'you', 'ann'),
        say(40, 'ann', 'ben'),
        say(80, 'ben', 'cat'),
        say(DONE_AT, 'cat', 'ben'),
      ],
      [chat('cat', 90, 95), chat('ann', 20, 30), chat('ben', 50, 70)]
    );
    expect(order).toEqual([
      'you>ann 10',
      'ann 20',
      'ann 30',
      'ann>ben 40',
      '[spec to doing]',
      'ben 50',
      'ben 70',
      'ben>cat 80',
      '[doing to review]',
      'cat 90',
      'cat 95',
      'cat>ben 1000',
      '[review to done]',
    ]);
    const times = items.map(({ at }) => at);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    expect(items.at(-1)?.at).toBe(DONE_AT);
    expect(notices).toEqual([]);
  });

  it('leaves out what was said about other tickets', () => {
    const { order } = build(
      [run('ann', 'doing')],
      [
        say(10, 'you', 'ann'),
        say(11, 'you', 'ann', 8),
        say(12, 'you', null, null),
      ],
      [chat('ann')]
    );
    expect(order).toEqual(['you>ann 10', '[doing to done]']);
  });

  it('shows no move between two runs on the same step', () => {
    const { order } = build(
      [run('ann', 'review'), run('ben', 'review')],
      [],
      [chat('ann', 10), chat('ben', 20)]
    );
    expect(order).toEqual(['ann 10', 'ben 20', '[review to done]']);
  });

  it('keeps notes that are for nobody', () => {
    const { order } = build([], [say(10, 'ann', null)], []);
    expect(order).toEqual(['ann>null 10']);
  });

  describe('without words in the chat', () => {
    const runs = [run('ann', 'spec'), run('ben', 'todo'), run('cat', 'doing')];
    const chats = [chat('ann', 10), chat('ben'), chat('cat', 60)];

    it('moves right after the message to that agent', () => {
      const said = [say(20, 'ann', 'ben'), say(50, 'ben', 'cat')];
      expect(build(runs, said, chats).order).toEqual([
        'ann 10',
        'ann>ben 20',
        '[spec to todo]',
        'ben>cat 50',
        '[todo to doing]',
        'cat 60',
        '[doing to done]',
      ]);
    });
    it('moves before the first message of that agent', () => {
      const said = [say(20, 'ann', 'you'), say(50, 'ben', 'cat')];
      expect(build(runs, said, chats).order).toEqual([
        'ann 10',
        'ann>you 20',
        '[spec to todo]',
        'ben>cat 50',
        '[todo to doing]',
        'cat 60',
        '[doing to done]',
      ]);
    });
    it('keeps the order of the runs when nothing tells', () => {
      expect(build(runs, [], chats).order).toEqual([
        'ann 10',
        '[spec to todo]',
        '[todo to doing]',
        'cat 60',
        '[doing to done]',
      ]);
    });
  });

  it('adds a chat only once, and finds where the agent came back', () => {
    const { order } = build(
      [run('ann', 'doing'), run('ben', 'review'), run('ann', 'doing')],
      [],
      [chat('ann', 10, 30), chat('ben', 20)]
    );
    expect(order).toEqual([
      'ann 10',
      '[doing to review]',
      'ben 20',
      '[review to doing]',
      'ann 30',
      '[doing to done]',
    ]);
  });

  it('takes no sign from after the ticket was done', () => {
    const { order } = build(
      [run('ann', 'doing'), run('ben', 'review')],
      [say(20, 'ann', 'ben')],
      [chat('ann', 10), chat('ben', DONE_AT + 5)]
    );
    expect(order).toEqual([
      'ann 10',
      'ann>ben 20',
      '[doing to review]',
      '[review to done]',
      'ben 1005',
    ]);
  });

  describe('what is missing', () => {
    const listFull = (from: number, length = 300) =>
      Array.from({ length }, (_, i) => say(from + i, 'you', 'zoe', 8));

    it('tells about each chat that is gone, once', () => {
      const again = run('ann', 'doing');
      const { notices, order } = build(
        [again, run('ben', 'review'), again],
        [],
        [gone('ann')]
      );
      expect(notices).toEqual([
        { kind: 'chat', run: again },
        { kind: 'chat', run: run('ben', 'review') },
      ]);
      expect(order).toEqual([
        '[doing to review]',
        '[review to doing]',
        '[doing to done]',
      ]);
    });
    it('tells when older messages can be gone', () => {
      const runs = [run('ann', 'doing')];
      const tell = (said: SaidSchema[], spoken: SpokenSchema) =>
        build(runs, said, [spoken]).notices;
      const gap = [{ kind: 'said' }];
      expect(tell(listFull(50), chat('ann', 10))).toEqual(gap);
      expect(tell(listFull(50), chat('ann'))).toEqual(gap);
      expect(tell(listFull(5), chat('ann', 10))).toEqual([]);
      expect(tell(listFull(50, 299), chat('ann', 10))).toEqual([]);
    });
  });
});
