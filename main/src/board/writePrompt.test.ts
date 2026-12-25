import { describe, expect, it } from 'vitest';

import type { Way } from './listWays';
import type { SavedTicket } from './savedBoard';
import { writeFollowUp, writePrompt } from './writePrompt';

const ticket: SavedTicket = {
  id: 12,
  request: 12,
  swarm: null,
  picked: false,
  title: 'Download button',
  step: 'doing',
  state: 'working',
  need: null,
  problem: '',
  agent: 'frontend',
  model: null,
  effort: null,
  wish: 'Teachers want a file.',
  brief: 'Add the button.',
  checks: [{ text: 'It downloads', state: 'open' }],
  rounds: 0,
  after: [],
  files: [],
  runs: [],
  at: 0,
  note: '',
  route: 'feature',
  next: null,
  home: null,
  runCount: 0,
  runsFrom: 0,
  tokens: 0,
  tokensFrom: 0,
  sent: {},
  isBack: false,
  cut: null,
  marks: {},
  before: '',
  hasActed: false,
  isAllowed: false,
  changedAt: 0,
  isPicking: false,
};
const way = (to: string, more: Partial<Way> = {}): Way => ({
  ...{ key: to, route: 'feature', to, ask: false, hint: '' },
  ...more,
});
const route = (id: string, name: string, about: string) => ({
  ...{ id, name, about, blocks: [], wires: [] },
});
const props = {
  ways: [way('review/reviewer')],
  routes: [route('feature', 'Feature', 'Big things')],
  ticket,
  spec: 'The whole spec.',
  mates: [
    { name: 'backend', description: 'Builds servers.' },
    { name: 'reviewer', description: 'Checks.' },
  ],
  copy: 'D:\\copy',
  missing: [],
};
const write = (more: Partial<Parameters<typeof writePrompt>[0]>) =>
  writePrompt({ ...props, job: 'build', ...more });

describe('writePrompt', () => {
  it('gives a builder the spec, the ticket and the checks', () => {
    const text = write({ missing: ['D:\\shop\\CLAUDE.md'] });
    expect(text).toContain('together with Backend, Reviewer');
    expect(text).toContain('<spec>\nThe whole spec.\n</spec>');
    expect(text).toContain('12. Download button\n\nAdd the button.');
    expect(text).toContain('- It downloads');
    expect(text).toContain('- D:\\shop\\CLAUDE.md');
    expect(text).not.toContain('Teachers want');
    expect(text).not.toContain('<note>');
  });
  it('does not repeat a spec that is the whole ticket', () => {
    const brief = 'The whole spec.\n\nThe user added: Blue';
    const text = write({ ticket: { ...ticket, brief } });
    expect(text).not.toContain('<spec>');
    expect(text.match(/The whole spec\./g)).toHaveLength(1);
    expect(text).toContain('The user added: Blue');
  });
  it('gives the first agent your own words', () => {
    const text = write({ job: 'spec', spec: '' });
    expect(text).toContain('<request>\nTeachers want a file.\n</request>');
    expect(text).not.toContain('<ticket>');
    expect(write({ spec: '' })).toContain('<request>');
  });
  it('names who can go on with it', () => {
    const ways = [
      way('doing/backend', { hint: 'it is about data' }),
      way('doing/'),
      way('done'),
    ];
    const text = write({ job: 'split', ways });
    expect(text).toContain('Choose in `next` who goes on with each ticket:');
    expect(text).toContain(
      '- `doing/backend`: Backend: Builds servers. Choose this when: it is about data'
    );
    expect(text).toContain('- `doing/`: whoever is free there');
    expect(text).toContain('- `done`: nobody goes on with it');
    expect(write({ job: 'split' })).not.toContain('`next`');
  });
  it('says what each route is for while none is picked', () => {
    const ways = [
      way('todo/manager', { key: 'feature: todo/manager' }),
      way('done', { key: 'question: done', route: 'question' }),
    ];
    const routes = [...props.routes, route('question', 'Question', 'Why?')];
    const open = { ...ticket, route: '' };
    const text = write({ job: 'spec', ways, routes, ticket: open });
    expect(text).toContain('- `question: done`: Question (Why?). nobody');
    expect(write({ job: 'spec', ways, routes })).not.toContain('Question (');
  });
  it('lets only the last step commit, and never push', () => {
    expect(write({})).toContain('Never commit, push or switch branches');
    const inPlace = write({ job: 'commit', copy: null });
    expect(inPlace).toContain('Stage only the files this ticket changed');
    expect(inPlace).toContain('Never push');
    expect(inPlace).not.toContain('Never commit');
    expect(write({ job: 'commit' })).toContain('Do not commit: the app does');
  });
  it('only talks about git where there is a copy', () => {
    expect(write({ job: 'check' })).toContain('git diff HEAD');
    const text = write({ job: 'check', copy: null, mates: [] });
    expect(text).not.toContain('git diff');
    expect(text).not.toContain('send_message');
  });
});

describe('writeFollowUp', () => {
  it('does not let new words replace work that was cut off', () => {
    const cut = { ...ticket, note: 'The user says: also b', cut: 'doing' };
    const text = writeFollowUp('build', cut as typeof ticket);
    expect(text).toMatch(/^The user says: also b\n\nYou were cut off/);
    expect(text).toContain('finish all of it');
    const done = { ...ticket, note: 'The user says: also b' };
    expect(writeFollowUp('build', done)).not.toContain('cut off');
  });
  it('says what is new, or just to go on', () => {
    expect(writeFollowUp('build', ticket)).toContain('Go on where you stopped');
    const note = 'Backend says: done';
    expect(writeFollowUp('check', { ...ticket, note })).toMatch(
      /^Backend says: done\n\nIt was worked on again.+Add the button\.\n<\/ticket>$/s
    );
  });
});
