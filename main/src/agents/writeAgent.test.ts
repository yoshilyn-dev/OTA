import { describe, expect, it } from 'vitest';

import { readAgent } from './readAgent';
import { writeAgent } from './writeAgent';

const FILE = `---
name: reviewer
description: Checks the work: all of it
tools: Read, Grep, Glob, Bash
model: inherit
color: orange
---

You are the reviewer.

Read first:
- AGENTS.md
- docs/rules.md
`;
const form = () => {
  const { tools, denied, servers, maxTurns, description, ...rest } =
    readAgent(FILE);
  return rest;
};

describe('readAgent', () => {
  it('reads what Setup shows', () => {
    expect(form()).toEqual({
      name: 'reviewer',
      model: 'inherit',
      effort: null,
      may: ['read', 'run'],
      skills: [],
      reads: ['AGENTS.md', 'docs/rules.md'],
      job: 'You are the reviewer.',
    });
  });
  it('reads what only Claude Code uses', () => {
    const more = `maxTurns: 12 # enough
mcpServers:
  - slack
  - browser:
      type: stdio
      args:
        - run
  - github # ours
`;
    const file = FILE.replace('color: orange\n', more);
    expect(readAgent(file)).toMatchObject({
      servers: ['slack', 'github'],
      maxTurns: 12,
    });
    expect(readAgent(FILE)).toMatchObject({ servers: [], maxTurns: null });
  });
});

describe('writeAgent', () => {
  it('leaves the file alone without changes', () => {
    expect(writeAgent(FILE, form())).toBe(FILE);
    const windows = FILE.replaceAll('\n', '\r\n');
    expect(writeAgent(windows, form())).toBe(windows);
  });
  it('changes one line for one change', () => {
    const next = writeAgent(FILE, { ...form(), effort: 'high' });
    expect(next).toBe(
      FILE.replace('color: orange', 'color: orange\neffort: high')
    );
    expect(writeAgent(next, form())).toBe(FILE);
  });
  it('gives and takes tools', () => {
    const next = writeAgent(FILE, { ...form(), may: ['read', 'edit'] });
    expect(next).toContain('tools: Read, Grep, Glob, Edit, Write\n');
    expect(next).toContain('description: Checks the work: all of it');
  });
  it('writes a new text and keeps the fields', () => {
    const next = writeAgent(FILE, {
      ...form(),
      job: 'Be kind.\n\nRead first: nothing.',
      reads: ['README.md'],
    });
    expect(next).toBe(
      `${FILE.slice(0, FILE.indexOf('You are'))}Be kind.\n\nRead first: nothing.\n\nRead first:\n- README.md\n`
    );
    expect(readAgent(next).job).toBe('Be kind.\n\nRead first: nothing.');
  });
  it('starts a new file, and describes the agent by its first line', () => {
    const next = writeAgent('', {
      ...form(),
      name: 'tester',
      reads: [],
      job: '# Tests the *app*\nMore.',
    });
    expect(readAgent(next)).toMatchObject({
      name: 'tester',
      description: 'Tests the *app*',
      may: ['read', 'run'],
      job: '# Tests the *app*\nMore.',
    });
    const later = writeAgent(next, {
      ...readAgent(next),
      job: 'Finds what breaks.',
    });
    expect(readAgent(later).description).toBe('Finds what breaks.');
  });
});
