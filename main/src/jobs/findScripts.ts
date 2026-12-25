import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';

import { z } from 'zod';

import { isInside } from '../isInside';

import type { ScriptFolderSchema } from '~shared/contract';

/** Enough for `shop/client` in a folder that holds all your projects. */
const DEPTH = 2;
const MOST_FOLDERS = 40;
const BORING = /^(\..*|node_modules|dist|out|build|coverage)$/;
const LOCKS = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['package-lock.json', 'npm'],
] as const;

const packageSchema = z.object({
  scripts: z.record(z.string(), z.string()).default({}),
});

const readScripts = async (folder: string) => {
  try {
    const text = await readFile(join(folder, 'package.json'), 'utf8');
    return packageSchema.parse(JSON.parse(text)).scripts;
  } catch {
    return {};
  }
};

/** In a workspace, only the top folder has the lock file. */
const findTool = (folder: string, project: string): string => {
  const lock = LOCKS.find(([file]) => existsSync(join(folder, file)));
  if (lock) return lock[1];
  const above = dirname(folder);
  return folder !== above && isInside(above, project)
    ? findTool(above, project)
    : 'npm';
};

const listFolders = async (
  folder: string,
  depth: number
): Promise<string[]> => {
  if (!depth) return [folder];
  const entries = await readdir(folder, { withFileTypes: true }).catch(
    () => []
  );
  const inside = entries
    .filter((entry) => entry.isDirectory() && !BORING.test(entry.name))
    .map(({ name }) => listFolders(join(folder, name), depth - 1));
  return [folder, ...(await Promise.all(inside)).flat()];
};

export const findScripts = async (
  project: string
): Promise<ScriptFolderSchema[]> => {
  const folders = await listFolders(project, DEPTH);
  const all = await Promise.all(
    folders.map(async (folder) => {
      const scripts = await readScripts(folder);
      const tool = findTool(folder, project);
      return {
        folder: relative(project, folder).replaceAll('\\', '/'),
        scripts: Object.entries(scripts)
          // `predev` runs by itself before `dev`.
          .filter(
            ([name]) =>
              !(name.replace(/^(pre|post)/, '') in scripts) ||
              !/^(pre|post)/.test(name)
          )
          .map(([name, does]) => ({
            name,
            does,
            command: `${tool} run ${/^[\w:.-]+$/.test(name) ? name : `"${name}"`}`,
          })),
      };
    })
  );
  return all
    .filter(({ folder, scripts }) => !folder || scripts.length)
    .slice(0, MOST_FOLDERS);
};
