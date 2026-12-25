import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { z } from 'zod';

const PROGRAM = 'main/index.js';
/** Built last, and it names every file of the window by its content. */
const PAGE = 'renderer/index.html';
const FILES = [PROGRAM, 'preload/index.cjs', PAGE];
/** The files that the page names can be written a moment after it. */
const SETTLED = 1000;

const manifestSchema = z.object({ version: z.string() });

type Props = { build: string; manifest: string };

/** Tells when there is a newer build on the disk than the one that is open. */
export const createUpdate = async ({ build, manifest }: Props) => {
  const readBuild = async (age: number) => {
    const [program, page] = await Promise.all(
      [PROGRAM, PAGE].map((file) => stat(join(build, file)))
    );
    if (!program || !page || page.mtimeMs < program.mtimeMs) return null;
    if (Date.now() - page.mtimeMs < age) return null;
    const hash = createHash('sha256');
    for (const file of FILES) hash.update(await readFile(join(build, file)));
    return hash.digest('hex');
  };
  // Halfway through a build, some of the files are gone.
  const read = (age: number) => readBuild(age).catch(() => null);
  const own = await read(0);

  return async (): Promise<{ id: string; version: string } | null> => {
    const id = await read(SETTLED);
    if (!id || id === own) return null;
    const text = await readFile(manifest, 'utf8');
    return { id, version: manifestSchema.parse(JSON.parse(text)).version };
  };
};
