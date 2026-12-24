import { describe, expect, it } from 'vitest';

import type { SavedTicket } from './savedBoard';
import { writeFollowUp, writePrompt } from './writePrompt';

const ticket: SavedTicket = {
  id: 12,
  request: 12,
  title: 'Download button',
  step: 'doing',
  state: 'working',
  need: null,
  problem: '',
  agent: 'frontend',
  wish: 'Teachers want a file.',
  brief: 'Add the button.',
  checks: [{ text: 'It downloads', state: 'open' }],
  rounds: 0,
  after: [],
  files: [],
  runs: [],
  at: 0,
  note: '',
  builder: null,
  cut: null,
};
const props = {
  ticket,
  spec: 'The whole spec.',
  mates: [
    { name: 'backend', description: 'Builds servers.', step: 'doing' },
    { name: 'reviewer', description: 'Checks.', step: 'review' },
  ] as const,
  isSplit: true,
  copy: 'D:\\copy',
  missing: [],
};
const write = (more: Partial<Parameters<typeof writePrompt>[0]>) =>
  writePrompt({ ...props, mates: [...props.mates], step: 'doing', ...more });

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
    const text = write({ step: 'spec', spec: '' });
    expect(text).toContain('<request>\nTeachers want a file.\n</request>');
    expect(text).not.toContain('<ticket>');
    expect(write({ spec: '' })).toContain('<request>');
  });
  it('names the builders to choose from', () => {
    const text = write({ step: 'todo' });
    expect(text).toContain('- backend: Builds servers.');
    expect(text).not.toContain('- reviewer');
    expect(write({ step: 'todo', isSplit: false })).toContain(
      'Whoever is free'
    );
  });
  it('only talks about git where there is a copy', () => {
    expect(write({ step: 'review' })).toContain('git diff HEAD');
    const text = write({ step: 'review', copy: null, mates: [] });
    expect(text).not.toContain('git diff');
    expect(text).not.toContain('send_message');
  });
});

describe('writeFollowUp', () => {
  it('does not let new words replace work that was cut off', () => {
    const cut = { ...ticket, note: 'The user says: also b', cut: 'doing' };
    const text = writeFollowUp('doing', cut as typeof ticket);
    expect(text).toMatch(/^The user says: also b\n\nYou were cut off/);
    expect(text).toContain('finish all of it');
    const done = { ...ticket, note: 'The user says: also b' };
    expect(writeFollowUp('doing', done)).not.toContain('cut off');
  });
  it('says what is new, or just to go on', () => {
    expect(writeFollowUp('doing', ticket)).toContain('Go on where you stopped');
    const note = 'Backend says: done';
    expect(writeFollowUp('review', { ...ticket, note })).toMatch(
      /^Backend says: done\n\nIt was worked on again.+Add the button\.\n<\/ticket>$/s
    );
  });
});
