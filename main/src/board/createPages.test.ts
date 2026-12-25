import { describe, expect, it } from 'vitest';

import { createPages } from './createPages';
import { newTicket } from './flow';
import type { SavedTicket } from './savedBoard';

import { DONE, USUAL_STEPS } from '~shared/steps';

type Part = Partial<SavedTicket>;

const make = (id: number, part: Part = {}): SavedTicket =>
  newTicket(id, `Title ${id}`, {
    ...{ route: 'feature', step: 'doing', changedAt: id },
    ...part,
  });
const open = (tickets: SavedTicket[], copies = true) =>
  createPages({ tickets, steps: USUAL_STEPS, copies, runs: new Map() });
const list = (tickets: SavedTicket[], step: string) =>
  open(tickets)
    .list(step, 0, 50)
    .tickets.map(({ id }) => id);
const RUN = { agent: 'backend', step: 'doing', chatId: '' };
const OVER = { step: DONE, state: 'done' } as const;

describe('createPages', () => {
  it('gives every ticket of a step exactly once, page by page', () => {
    // Many were changed at the same time, so only their number tells them apart.
    const all = Array.from({ length: 1000 }, (_, i) =>
      make(i + 1, { ...(i % 2 && OVER), changedAt: i % 7 })
    );
    for (const step of ['doing', DONE]) {
      const ids: number[] = [];
      let more = true;
      while (more) {
        const page = open(all).list(step, ids.length, 30);
        ids.push(...page.tickets.map(({ id }) => id));
        more = page.more;
      }
      expect(ids).toHaveLength(500);
      expect(new Set(ids).size).toBe(500);
    }
    expect(open(all).list('doing', 500, 30)).toEqual({
      ...{ step: 'doing', tickets: [], more: false },
    });
  });

  it('starts with what is live, then with what changed last', () => {
    const waiting = Array.from({ length: 40 }, (_, i) => make(i + 10));
    const old = [
      make(1, { state: 'working' }),
      make(2, { state: 'yours' }),
      make(3, { state: 'ready' }),
    ];
    const ids = list([...old, ...waiting], 'doing');
    expect(ids.slice(0, 4)).toEqual([2, 1, 49, 48]);
    expect(ids.at(-1)).toBe(3);
    const done = [
      make(1, { changedAt: 9 }),
      make(2),
      make(3, { changedAt: 2 }),
    ];
    expect(
      list(
        done.map((ticket) => ({ ...ticket, ...OVER })),
        DONE
      )
    ).toEqual([1, 3, 2]);
  });

  it('counts each step, and only says how many are done', () => {
    const all = [make(1, { step: 'gone' }), make(2, OVER)];
    const steps = open(all).listSteps();
    expect(steps.map(({ id, count, more }) => [id, count, more])).toEqual([
      ['spec', 1, false],
      ['todo', 0, false],
      ['doing', 0, false],
      ['review', 0, false],
      ['done', 1, true],
    ]);
    expect(steps[0]?.tickets).toMatchObject([{ id: 1, step: 'gone' }]);
    expect(steps.at(-1)?.tickets).toEqual([]);
    expect(open([]).listSteps().at(-1)?.more).toBe(false);
  });

  it('adds what a run has done so far, and keeps notes to itself', () => {
    const { list: read } = createPages({
      tickets: [make(1, { tokens: 5, note: 'Secret' })],
      steps: USUAL_STEPS,
      copies: true,
      runs: new Map([[1, { act: 'Edit a.ts', tokens: 7 }]]),
    });
    const [ticket] = read('doing', 0, 1).tickets;
    expect(ticket).toMatchObject({ act: 'Edit a.ts', tokens: 12 });
    expect(ticket).not.toHaveProperty('note');
    expect(ticket).not.toHaveProperty('isPicking');
  });

  it('knows what a ticket waits for, also outside its page', () => {
    const newer = Array.from({ length: 60 }, (_, i) =>
      make(i + 10, { step: 'spec' })
    );
    const all = [
      make(1, { state: 'working', runs: [RUN] }),
      make(2, { request: 1, after: [1] }),
      make(3),
      ...newer,
    ];
    const waits = (copies: boolean) =>
      [2, 3].map((id) => open(all, copies).find(id)?.waitsFor);
    expect(waits(true)).toEqual([[1], []]);
    expect(waits(false)).toEqual([[1], [1]]);
    expect(open(all).countNext()).toBe(61);
    expect(open(all, false).countNext()).toBe(60);
  });

  it('knows whether the versions of a swarm wait for each other', () => {
    const built = make(1, { swarm: 1, state: 'ready' });
    const find = (state: SavedTicket['state']) =>
      open([built, make(2, { swarm: 1, state })]).find(1)?.ready;
    expect(find('working')).toBe('Waits for the other versions.');
    expect(find('ready')).toBe('Waits for the pick.');
  });

  it('only lets a ticket that nobody started become a swarm', () => {
    const can = (part: Part, ...others: SavedTicket[]) =>
      open([make(1, part), ...others]).find(1)?.canSwarm;
    expect(can({}, make(2))).toBe(true);
    expect(can({ state: 'yours' })).toBe(false);
    expect(can({ runs: [RUN] })).toBe(false);
    expect(can({ swarm: 1 })).toBe(false);
    expect(can({}, make(2, { request: 1, ...OVER }))).toBe(false);
  });

  it('names what goes together, and what goes when you throw it away', () => {
    const all = [
      make(3, { request: 1 }),
      make(1),
      make(2, { request: 1, ...OVER }),
      make(6, { swarm: 5, picked: true }),
      make(5, { swarm: 5 }),
      make(7, { swarm: 5, ...OVER }),
    ];
    const read = (id: number) => {
      const ticket = open(all).find(id);
      return [ticket?.together, ticket?.discarded].map((mates) =>
        mates?.map((mate) => mate.id)
      );
    };
    expect(read(3)).toEqual([
      [1, 3],
      [1, 3],
    ]);
    expect(read(6)).toEqual([[6], [5, 6]]);
    expect(read(5)).toEqual([[5], [5]]);
    expect(open(all).find(5)?.together).toEqual([
      { id: 5, title: 'Title 5', step: 'doing', state: 'waiting', next: null },
    ]);
  });
});
