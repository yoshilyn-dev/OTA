import { describe, expect, it } from 'vitest';

import { listNews, type WholeBoard } from './listNews';

import type { AskSchema } from '~shared/contract';

type Ticket = WholeBoard['tickets'][number];

const ticket = (id: number, part: Partial<Ticket> = {}): Ticket => ({
  id,
  request: id,
  title: `Title ${id}`,
  step: 'doing',
  state: 'working',
  need: null,
  problem: '',
  runCount: 1,
  ...part,
});
const board = (
  tickets: Ticket[],
  part: Partial<WholeBoard> = {}
): WholeBoard => ({
  tickets,
  asks: [],
  paused: false,
  limit: null,
  ...part,
});
const asked = (ask: AskSchema) => [{ ticket: 1, agent: 'backend', ask }];
const RESTING = { used: 80, until: 1, state: 'resting' } as const;
const WAITING = { state: 'waiting' } as const;
const DONE = { step: 'done', state: 'done' } as const;

describe('listNews', () => {
  it('has none for a board you just opened, or when nothing changed', () => {
    const now = board([ticket(1, { state: 'yours', need: 'go' })]);
    expect(listNews(null, now)).toEqual([]);
    expect(listNews(now, now)).toEqual([]);
    expect(listNews(board([ticket(1)]), board([ticket(1, WAITING)]))).toEqual(
      []
    );
  });

  it.each([
    ['go', '', 'needs you', 'It waits for your yes.'],
    ['merge', '', 'needs you', 'It is ready to merge.'],
    ['stuck', 'No md file.', 'needs you', 'No md file.'],
    ['rounds', 'It fails.', 'needs you', 'The review did not pass. It fails.'],
    ['limit', 'All tokens.', 'stopped at a limit', 'All tokens.'],
  ] as const)('tells why a ticket stops for %s', (need, problem, what, why) => {
    const now = board([ticket(1, { state: 'yours', need, problem })]);
    expect(listNews(board([ticket(1)]), now)).toEqual([
      { ticket: 1, title: `Ticket 1 ${what}`, body: `Title 1\n${why}` },
    ]);
  });

  it('tells again when a ticket needs something else', () => {
    const was = board([ticket(1, { state: 'yours', need: 'go' })]);
    const now = board([ticket(1, { state: 'yours', need: 'merge' })]);
    expect(listNews(was, now)).toHaveLength(1);
  });

  it('tells each question of an agent once', () => {
    const question = { header: '', multiSelect: false, options: [] };
    const first = asked({
      id: 'a',
      kind: 'question',
      questions: [{ ...question, question: 'Red or blue?' }],
    });
    const second = asked({
      id: 'b',
      kind: 'permission',
      title: 'Run a command',
      detail: '',
      about: '',
      always: null,
    });
    const third = asked({ id: 'c', kind: 'plan', plan: '' });
    const none = board([ticket(1)]);
    const one = board([ticket(1)], { asks: first });
    const all = board([ticket(1)], { asks: [...first, ...second, ...third] });
    expect(listNews(none, one)).toEqual([
      {
        ticket: 1,
        title: 'Ticket 1 needs you',
        body: 'Title 1\nBackend asks: Red or blue?',
      },
    ]);
    expect(listNews(one, all).map(({ body }) => body)).toEqual([
      'Title 1\nBackend asks for permission: Run a command',
      'Title 1\nBackend has a plan for you.',
    ]);
    expect(listNews(all, none)).toEqual([]);
  });

  it('tells once when all parts of a request are done', () => {
    const was = board([1, 2, 3].map((id) => ticket(id, { request: 1 })));
    const now = board(
      [1, 2, 3].map((id) => ticket(id, { request: 1, ...DONE }))
    );
    expect(listNews(was, now)).toEqual([
      {
        ticket: 1,
        title: 'Tickets 1, 2 and 3 are done',
        body: 'Title 1\nTitle 2\nTitle 3',
      },
    ]);
    expect(listNews(board([ticket(4)]), board([ticket(4, DONE)]))).toEqual([
      { ticket: 4, title: 'Ticket 4 is done', body: 'Title 4' },
    ]);
  });

  it('tells when the limit of your plan holds up a ticket', () => {
    const was = board([ticket(1), ticket(2, { ...WAITING, runCount: 0 })], {
      limit: RESTING,
    });
    const now = board(
      [ticket(1, WAITING), ticket(2, { ...WAITING, runCount: 0 })],
      { limit: RESTING }
    );
    expect(listNews(was, now)).toEqual([
      {
        ticket: 1,
        title: 'Ticket 1 stopped at a limit',
        body: 'Title 1\nWork goes on by itself once your Claude limit starts over.',
      },
    ]);
    expect(listNews(now, now)).toEqual([]);
    expect(listNews(was, { ...now, paused: true })).toEqual([]);
    expect(listNews({ ...now, limit: null }, now)).toHaveLength(1);
  });

  it('keeps a long text short', () => {
    const problem = 'x'.repeat(5000);
    const now = board([ticket(1, { state: 'yours', need: 'stuck', problem })]);
    expect(listNews(board([ticket(1)]), now)[0]?.body).toHaveLength(201);
  });
});
