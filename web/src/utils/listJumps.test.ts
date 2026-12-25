import { describe, expect, it } from 'vitest';

import { listJumps } from './listJumps';

import type { ChatSummarySchema, JobSchema } from '~shared/contract';

const chat = (id: string, title: string, first = '') =>
  ({
    id,
    title,
    first,
    project: 'D:\\shop',
    projectName: 'shop',
    startedAt: null,
    lastUsed: 0,
  }) satisfies ChatSummarySchema;

const job = (id: string, state: JobSchema['state'], folder = '') => ({
  id,
  command: 'npm run dev',
  folder,
  project: 'D:\\shop',
  state,
});

const PLACES = {
  tickets: [
    { id: 24, title: 'Dark invoices' },
    { id: 25, title: 'Faster search' },
  ],
  chats: [chat('a', 'Fix the login'), chat('b', '', 'Why is it dark?')],
  projects: [{ path: 'D:\\darkroom', name: 'Darkroom' }],
  jobs: [job('one', 'running', 'web'), job('two', 'done')],
  pages: [
    { id: 'board', name: 'Board' },
    { id: 'run', name: 'Run' },
  ],
} as const;
const list = (find: string, places = {}) =>
  listJumps(
    {
      ...PLACES,
      tickets: [...PLACES.tickets],
      chats: [...PLACES.chats],
      projects: [...PLACES.projects],
      jobs: [...PLACES.jobs],
      ...places,
    },
    find
  ).map(({ kind, name }) => `${kind}: ${name}`);

describe('listJumps', () => {
  it('lists all five kinds in order when nothing is typed', () => {
    expect(list('')).toEqual([
      'Ticket: 24 Dark invoices',
      'Ticket: 25 Faster search',
      'Chat: Fix the login',
      'Chat: Why is it dark?',
      'Project: Darkroom',
      'Command: npm run dev, web',
      'Page: Board',
      'Page: Run',
    ]);
  });
  it('finds any part of a name in any case, over all kinds', () => {
    expect(list('DARK')).toEqual([
      'Ticket: 24 Dark invoices',
      'Chat: Why is it dark?',
      'Project: Darkroom',
    ]);
    expect(list('voic')).toEqual(['Ticket: 24 Dark invoices']);
    expect(list(' oar ')).toEqual(['Page: Board']);
  });
  it('finds a ticket by its number', () => {
    expect(list('25')).toEqual(['Ticket: 25 Faster search']);
  });
  it('names a command by its folder, or by its project at the top', () => {
    const jobs = [job('one', 'running', 'apps/web'), job('two', 'running')];
    expect(list('npm', { jobs })).toEqual([
      'Command: npm run dev, web',
      'Command: npm run dev, shop',
    ]);
  });
  it('leaves out commands that have ended', () => {
    const jobs = [job('a', 'done'), job('b', 'failed'), job('c', 'stopped')];
    expect(list('npm', { jobs })).toEqual([]);
  });
  it('shows the first 3 of each kind, so no kind pushes out another', () => {
    const four = [1, 2, 3, 4];
    const places = {
      tickets: four.map((id) => ({ id, title: 'Same' })),
      chats: four.map((id) => chat(`${id}`, `Same chat ${id}`)),
      projects: four.map((id) => ({ path: `D:\\${id}`, name: `Same ${id}` })),
      jobs: four.map((id) => job(`${id}`, 'running', `same${id}`)),
      pages: four.map((id) => ({ id: `${id}`, name: `Same page ${id}` })),
    };
    expect(list('same', places)).toEqual([
      'Ticket: 1 Same',
      'Ticket: 2 Same',
      'Ticket: 3 Same',
      'Chat: Same chat 1',
      'Chat: Same chat 2',
      'Chat: Same chat 3',
      'Project: Same 1',
      'Project: Same 2',
      'Project: Same 3',
      'Command: npm run dev, same1',
      'Command: npm run dev, same2',
      'Command: npm run dev, same3',
      'Page: Same page 1',
      'Page: Same page 2',
      'Page: Same page 3',
    ]);
  });
  it('is empty when nothing matches', () => {
    expect(list('zebra')).toEqual([]);
  });
});
