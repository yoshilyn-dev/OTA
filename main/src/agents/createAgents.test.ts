import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createAgents } from './createAgents';

import type { AgentFormSchema } from '~shared/board';

const form: AgentFormSchema = {
  name: 'tester',
  model: 'haiku',
  effort: 'low',
  may: ['read'],
  skills: [],
  reads: [],
  job: 'Tries things.',
};
let root: string;
let project: string;
let agents: ReturnType<typeof createAgents>;

const put = (folder: string, file: string, text: string) => {
  mkdirSync(join(folder, 'agents'), { recursive: true });
  writeFileSync(join(folder, 'agents', file), text);
};
const listFiles = () => readdir(join(project, '.claude/agents'));

describe('createAgents', () => {
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'office-team-'));
    project = join(root, 'shop');
    agents = createAgents(join(root, 'user'));
    put(join(root, 'user'), 'r.md', '---\nname: reviewer\nmodel: opus\n---\nA');
    put(join(root, 'user'), 'mine.md', '---\nname: mine\n---\nMine');
    put(join(project, '.claude'), 'odd.md', '---\nname: ../Odd\n---\nNo');
    put(join(project, '.claude'), 'reviewer.md', '---\nname: reviewer\n---\nB');
  });
  afterEach(() => rmSync(root, { recursive: true }));

  it('lists yours and those of the project, which come first', async () => {
    const all = await agents.list(project);
    expect(all.map(({ name, scope, job }) => [name, scope, job])).toEqual([
      ['reviewer', 'project', 'B'],
      ['mine', 'user', 'Mine'],
    ]);
  });
  it('adds, renames and removes an agent', async () => {
    await agents.save(project, form);
    await expect(agents.save(project, form)).rejects.toThrow('already');
    await agents.save(project, { ...form, name: 'breaker' }, 'tester');
    expect(await listFiles()).toEqual(['breaker.md', 'odd.md', 'reviewer.md']);
    const file = join(project, '.claude/agents/breaker.md');
    expect(await readFile(file, 'utf8')).toContain('name: breaker\n');
    await expect(
      agents.save(project, { ...form, name: 'reviewer' }, 'breaker')
    ).rejects.toThrow('already');
    await agents.remove(project, 'breaker');
    await expect(agents.remove(project, 'breaker')).rejects.toThrow('no agent');
    await expect(agents.remove(project, 'mine')).rejects.toThrow('stays');
  });
  it('changes only what it is told in the file as it is now', async () => {
    await agents.save(project, form);
    const file = join(project, '.claude/agents/tester.md');
    const text = await readFile(file, 'utf8');
    writeFileSync(
      file,
      text.replace('haiku', 'opus').replaceAll('Tries', 'Does')
    );
    await agents.save(project, { effort: 'high' }, 'tester');
    expect(await agents.find(project, 'tester')).toMatchObject({
      model: 'opus',
      effort: 'high',
      job: 'Does things.',
    });
    await expect(agents.save(project, { name: 'new' })).rejects.toThrow();
  });
  it('starts a team around the agents that are there', async () => {
    const { places, mascots } = await agents.startTeam(project);
    expect(places.map(({ agent }) => agent)).toEqual([
      'translator',
      'project-manager',
      'backend',
      'frontend',
      'reviewer',
    ]);
    expect(mascots.reviewer).toBe('reviewer');
    expect((await agents.find(project, 'reviewer')).job).toBe('B');
    expect(await agents.find(project, 'translator')).toMatchObject({
      model: 'haiku',
      may: ['read'],
      description: 'Turns what the user says into a short spec with checks.',
    });
    expect(await agents.startTeam(project)).toEqual({ places, mascots });
  });
});
