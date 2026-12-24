import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

import type { createAgents } from '../agents/createAgents';
import type { createCopies } from '../copies/createCopies';
import { createStore } from '../createStore';

import { type FlowSchema, flowSchema, type SetupSchema } from '~shared/board';

const FIRST_FLOW: FlowSchema = {
  places: [],
  mascots: {},
  share: 'split',
  askAfter: ['spec'],
  rounds: 3,
  atOnce: 2,
  pauseAt: 80,
  bring: [],
};
const TEXTS = ['', '.claude/rules', 'docs'];

type Props = {
  agents: ReturnType<typeof createAgents>;
  copies: ReturnType<typeof createCopies>;
  userFolder: string;
};

const listTexts = async (project: string) => {
  const lists = await Promise.all(
    TEXTS.map(async (folder) => {
      const files = await readdir(join(project, folder)).catch(() => []);
      return files
        .filter((file) => file.endsWith('.md'))
        .map((file) => (folder ? `${folder}/${file}` : file));
    })
  );
  return lists.flat();
};

const listSkills = async (folders: string[]) => {
  const lists = await Promise.all(
    folders.map(async (folder) => {
      const names = await readdir(folder).catch(() => []);
      return names.filter((name) => existsSync(join(folder, name, 'SKILL.md')));
    })
  );
  return [...new Set(lists.flat())].sort();
};

export const createSetup = ({ agents, copies, userFolder }: Props) => {
  const open = (project: string) =>
    createStore(
      join(project, '.claude', 'office.json'),
      flowSchema,
      FIRST_FLOW
    );

  const readFlow = async (project: string): Promise<FlowSchema> => {
    const [flow, all] = await Promise.all([
      open(project).read(),
      agents.list(project),
    ]);
    const known = new Set(all.map(({ name }) => name));
    const places = flow.places.filter(({ agent }) => known.has(agent));
    return { ...flow, places };
  };

  const saveFlow = (project: string, flow: FlowSchema) =>
    open(project).change(() => flow);

  const read = async (project: string): Promise<SetupSchema> => {
    const [flow, all, skills, files, ignored, canCopy] = await Promise.all([
      readFlow(project),
      agents.list(project),
      listSkills([
        join(project, '.claude', 'skills'),
        join(userFolder, 'skills'),
      ]),
      listTexts(project),
      copies.listLeftOut(project),
      copies.canCopy(project),
    ]);
    return { flow, agents: all, skills, files, ignored, copies: canCopy };
  };

  const startTeam = async (project: string) => {
    const team = await agents.startTeam(project);
    const flow = await readFlow(project);
    await saveFlow(project, { ...flow, ...team });
  };

  const saveAgent = async (
    project: string,
    form: Parameters<typeof agents.save>[1],
    was?: string
  ) => {
    const flow = await readFlow(project);
    await agents.save(project, form, was);
    const name = form.name ?? was;
    if (!was || !name || was === name) return;
    const { [was]: mascot, ...mascots } = flow.mascots;
    if (mascot) mascots[name] = mascot;
    const places = flow.places.map((place) =>
      place.agent === was ? { ...place, agent: name } : place
    );
    await saveFlow(project, { ...flow, places, mascots });
  };

  /** Otherwise the next agent with that name would get its looks. */
  const removeAgent = async (project: string, name: string) => {
    await agents.remove(project, name);
    const flow = await readFlow(project);
    const { [name]: _, ...mascots } = flow.mascots;
    await saveFlow(project, { ...flow, mascots });
  };

  return { read, readFlow, saveFlow, startTeam, saveAgent, removeAgent };
};
