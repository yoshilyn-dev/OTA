import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { readFrontmatter } from './readFrontmatter';

import { type EffortSchema, effortSchema } from '~shared/contract';

const readAgents = async (folder: string) => {
  const files = await readdir(folder, { recursive: true }).catch(() => []);
  return Promise.all(
    files
      .filter((file) => file.endsWith('.md'))
      .map(async (file) =>
        readFrontmatter(await readFile(join(folder, file), 'utf8'))
      )
  );
};

/** Claude Code ignores the effort of an agent that runs as its own chat. */
export const findAgentEffort = async (
  name: string,
  folders: string[]
): Promise<EffortSchema | undefined> => {
  for (const folder of folders) {
    const agents = await readAgents(join(folder, 'agents'));
    const agent = agents.find((each) => each.name === name);
    if (agent) return effortSchema.safeParse(agent.effort).data;
  }
  throw new Error(`There is no agent called ${name} in this project.`);
};
