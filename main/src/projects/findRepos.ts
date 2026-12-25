import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';

import { listFolders } from '../listFolders';

import { readGit } from './readGit';

import type { RepoSchema } from '~shared/contract';

/** The project itself, when git knows it, and the repositories inside it. */
export const findRepos = async (project: string): Promise<RepoSchema[]> => {
  const folders = await listFolders(project);
  const likely = folders.filter(
    (folder) => folder === project || existsSync(join(folder, '.git'))
  );
  const all = await Promise.all(
    likely.map(async (folder) => ({
      folder: relative(project, folder).replaceAll('\\', '/'),
      changed: (await readGit(folder)).changed,
    }))
  );
  return all.flatMap(({ folder, changed }) =>
    changed === null ? [] : [{ folder, changed }]
  );
};
