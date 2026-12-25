import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

/** Enough for `shop/client` in a folder that holds all your projects. */
const DEPTH = 2;
const BORING = /^(\..*|node_modules|dist|out|build|coverage)$/;

/** The folder itself comes first. */
export const listFolders = async (
  folder: string,
  depth = DEPTH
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
