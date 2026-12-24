import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createAgents } from '../agents/createAgents';
import { createCopies } from '../copies/createCopies';

import { createSetup } from './createSetup';

let root: string;
let agents: ReturnType<typeof createAgents>;
let setup: ReturnType<typeof createSetup>;

describe('createSetup', () => {
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'office-setup-'));
    const userFolder = join(root, 'user');
    agents = createAgents(userFolder);
    setup = createSetup({ agents, copies: createCopies(), userFolder });
    mkdirSync(join(root, '.claude/skills/pixels'), { recursive: true });
    writeFileSync(join(root, '.claude/skills/pixels/SKILL.md'), '');
    mkdirSync(join(root, '.claude/skills/empty'));
    writeFileSync(join(root, 'AGENTS.md'), '');
  });
  afterEach(() => rmSync(root, { recursive: true }));

  it('starts empty and asks after the spec', async () => {
    expect(await setup.read(root)).toMatchObject({
      flow: { places: [], askAfter: ['spec'], rounds: 3, pauseAt: 80 },
      agents: [],
      skills: ['pixels'],
      files: ['AGENTS.md'],
      ignored: [],
      copies: false,
    });
  });
  it('keeps the place and the looks of a renamed agent', async () => {
    await setup.startTeam(root);
    const old = await agents.find(root, 'backend');
    await setup.saveAgent(root, { ...old, name: 'server' }, 'backend');
    const flow = await setup.readFlow(root);
    expect(flow.places[2]).toEqual({ agent: 'server', step: 'doing' });
    expect(flow.mascots).toMatchObject({ server: 'builder' });
    expect(flow.mascots.backend).toBeUndefined();
    const saved = readFileSync(join(root, '.claude/office.json'), 'utf8');
    expect(JSON.parse(saved)).toEqual(flow);
  });
  it('forgets the looks of an agent you removed', async () => {
    await setup.startTeam(root);
    await setup.removeAgent(root, 'backend');
    const flow = await setup.readFlow(root);
    expect(flow.places.map(({ agent }) => agent)).not.toContain('backend');
    expect(flow.mascots.backend).toBeUndefined();
    expect(flow.mascots.frontend).toBe('painter');
  });
  it('forgets the place of an agent whose file is gone', async () => {
    await setup.startTeam(root);
    await agents.remove(root, 'frontend');
    const { places } = await setup.readFlow(root);
    expect(places.map(({ agent }) => agent)).not.toContain('frontend');
  });
});
