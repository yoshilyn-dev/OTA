import { constants } from 'node:fs';
import {
  copyFile,
  mkdir,
  readFile,
  rename,
  stat,
  writeFile,
} from 'node:fs/promises';
import { dirname } from 'node:path';

import type { z } from 'zod';

const isMissing = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

const keepDamaged = async (file: string) => {
  const { mtimeMs } = await stat(file);
  const kept = `${file}.${Math.round(mtimeMs)}.damaged`;
  await copyFile(file, kept, constants.COPYFILE_EXCL);
};

export const createStore = <T>(
  file: string,
  schema: z.ZodType<T>,
  empty: T
) => {
  let last: Promise<unknown> = Promise.resolve();

  /** Empty only when there is no file yet. Leaves one it cannot read alone. */
  const readOrFail = async (): Promise<T> => {
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch (error) {
      if (isMissing(error)) return empty;
      throw error;
    }
    return schema.parse(JSON.parse(text));
  };

  const read = async (): Promise<T> => {
    try {
      return await readOrFail();
    } catch {
      // It can be kept already.
      await keepDamaged(file).catch(() => undefined);
      return empty;
    }
  };

  return {
    read,
    readOrFail,
    change: (edit: (value: T) => T): Promise<void> => {
      const next = last.then(async () => {
        const text = JSON.stringify(edit(await read()), null, 2);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.new`, text);
        await rename(`${file}.new`, file);
      });
      last = next.catch(() => undefined);
      return next;
    },
  };
};
