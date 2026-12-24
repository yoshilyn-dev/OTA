import { existsSync } from 'node:fs';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

import { readAgent } from './readAgent';
import { USUAL_TEAM } from './usualTeam';
import { writeAgent } from './writeAgent';

import {
  type AgentFormSchema,
  type AgentSchema,
  agentFormSchema,
  agentNameSchema,
  type BlockSchema,
  type FlowSchema,
} from '~shared/board';

type Team = Pick<FlowSchema, 'mascots'> & { places: BlockSchema[] };

const save = async (path: string, text: string) => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.new`, text);
  await rename(`${path}.new`, path);
};

export const createAgents = (userFolder: string) => {
  const readFolder = async (
    folder: string,
    scope: AgentSchema['scope']
  ): Promise<AgentSchema[]> => {
    const files = await readdir(folder, { recursive: true }).catch(() => []);
    const paths = files.filter((file) => file.endsWith('.md')).sort();
    const agents = await Promise.all(
      paths.map(async (file) => {
        const path = join(folder, file);
        const source = await readFile(path, 'utf8');
        const { tools, denied, servers, maxTurns, ...agent } =
          readAgent(source);
        return { ...agent, scope, source, path };
      })
    );
    return agents.filter(({ name }) => agentNameSchema.safeParse(name).success);
  };

  const list = async (project: string) => {
    const [own, yours] = await Promise.all([
      readFolder(join(project, '.claude', 'agents'), 'project'),
      readFolder(join(userFolder, 'agents'), 'user'),
    ]);
    const all = new Map<string, AgentSchema>();
    for (const agent of [...own, ...yours]) {
      if (!all.has(agent.name)) all.set(agent.name, agent);
    }
    return [...all.values()];
  };

  const find = async (project: string, name: string) => {
    const agent = (await list(project)).find((each) => each.name === name);
    if (agent) return agent;
    throw new Error(`There is no agent called ${name} in this project.`);
  };

  const saveOne = async (
    project: string,
    change: Partial<AgentFormSchema>,
    was?: string
  ) => {
    const old = was && (await find(project, was));
    const form = agentFormSchema.parse({ ...(old || {}), ...change });
    const all = await list(project);
    const isTaken = all.some(({ name }) => name === form.name);
    if (form.name !== was && isTaken) {
      throw new Error(`There is already an agent called ${form.name}.`);
    }
    if (!old) {
      const path = join(project, '.claude', 'agents', `${form.name}.md`);
      if (existsSync(path)) throw new Error(`${path} is already there.`);
      return save(path, writeAgent('', form));
    }
    const text = writeAgent(old.source, form);
    const isNamedAfter = basename(old.path) === `${was}.md`;
    const path = isNamedAfter
      ? join(dirname(old.path), `${form.name}.md`)
      : old.path;
    if (path !== old.path && existsSync(path)) {
      throw new Error(`${path} is already there.`);
    }
    await save(path, text);
    if (path !== old.path) await rm(old.path);
  };

  const remove = async (project: string, name: string) => {
    const { path, scope } = await find(project, name);
    if (scope === 'user') {
      throw new Error('Every project uses this agent, so it stays.');
    }
    await rm(path);
  };

  const startTeam = async (project: string): Promise<Team> => {
    const all = await list(project);
    const team: Team = { places: [], mascots: {} };
    for (const { fits, step, mascot, ...form } of USUAL_TEAM) {
      const known = all.find(({ name }) => fits.test(name))?.name;
      if (!known) await saveOne(project, form);
      const agent = known ?? form.name;
      team.places.push({ agent, step });
      team.mascots[agent] = mascot;
    }
    return team;
  };

  return { list, find, save: saveOne, remove, startTeam };
};
