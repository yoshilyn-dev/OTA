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

import type { RouteSchema, WireSchema } from '~shared/board';
import { listProblems } from '~shared/routes/listProblems';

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

  it('starts with four steps and an empty route', async () => {
    expect(await setup.read(root)).toMatchObject({
      flow: {
        steps: [
          { id: 'spec' },
          { id: 'todo' },
          { id: 'doing' },
          { id: 'review' },
        ],
        routes: [{ id: 'feature', blocks: [], wires: [] }],
        mostRuns: 10,
        mostTokens: 1_000_000,
        pauseAt: 80,
      },
      agents: [],
      skills: ['pixels'],
      files: ['AGENTS.md'],
      ignored: [],
      copies: false,
    });
  });
  it('starts a team on three routes that all work', async () => {
    await setup.startTeam(root);
    const { routes, steps } = await setup.readFlow(root);
    expect(routes.map((route) => route.name)).toEqual([
      'Feature',
      'Quick fix',
      'Question',
    ]);
    expect(routes.flatMap((route) => listProblems(route, steps))).toEqual([]);
    const asked = routes.flatMap(({ wires }) => wires.filter((w) => w.ask));
    expect(asked).toMatchObject([{ from: 'spec/translator' }]);
  });
  it('keeps your own steps when you start a team', async () => {
    const flow = await setup.readFlow(root);
    const own = { id: 'ship', name: 'Ship', kind: 'commit', share: 'split' };
    const steps = [...flow.steps, own] as typeof flow.steps;
    await setup.saveFlow(root, { ...flow, steps });
    await setup.startTeam(root);
    expect((await setup.readFlow(root)).steps.at(-1)).toEqual(own);
  });
  it('neither saves nor reads a circle', async () => {
    await setup.startTeam(root);
    const flow = await setup.readFlow(root);
    const [route, ...others] = flow.routes as [RouteSchema];
    const [first] = route.wires as [WireSchema];
    const back = { ...first, from: 'review/reviewer', to: 'spec/translator' };
    const round = { ...route, wires: [...route.wires, back] };
    const next = { ...flow, routes: [round, ...others] };
    await expect(setup.saveFlow(root, next)).rejects.toThrow('circle');
    const file = join(root, '.claude/office.json');
    writeFileSync(file, JSON.stringify(next));
    expect(await setup.readFlow(root)).toEqual(flow);
  });
  it('keeps the place and the looks of a renamed agent', async () => {
    await setup.startTeam(root);
    const old = await agents.find(root, 'backend');
    await setup.saveAgent(root, { ...old, name: 'server' }, 'backend');
    const flow = await setup.readFlow(root);
    const [route] = flow.routes;
    expect(route?.blocks[2]).toEqual({ agent: 'server', step: 'doing' });
    expect(JSON.stringify(flow.routes)).not.toContain('backend');
    expect(route && listProblems(route, flow.steps)).toEqual([]);
    expect(flow.mascots).toMatchObject({ server: 'builder' });
    expect(flow.mascots.backend).toBeUndefined();
    const saved = readFileSync(join(root, '.claude/office.json'), 'utf8');
    expect(JSON.parse(saved)).toEqual(flow);
  });
  it('forgets the looks of an agent you removed', async () => {
    await setup.startTeam(root);
    await setup.removeAgent(root, 'backend');
    const flow = await setup.readFlow(root);
    expect(JSON.stringify(flow.routes)).not.toContain('backend');
    expect(flow.mascots.backend).toBeUndefined();
    expect(flow.mascots.frontend).toBe('painter');
  });
  it('forgets the place of an agent whose file is gone', async () => {
    await setup.startTeam(root);
    await agents.remove(root, 'frontend');
    const { routes, steps } = await setup.readFlow(root);
    expect(JSON.stringify(routes)).not.toContain('frontend');
    expect(routes.flatMap((route) => listProblems(route, steps))).toEqual([]);
  });
});
