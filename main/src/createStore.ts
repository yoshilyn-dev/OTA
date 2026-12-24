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

  const read = async (): Promise<T> => {
    try {
      return schema.parse(JSON.parse(await readFile(file, 'utf8')));
    } catch {
      // There is no file yet, or it was kept before.
      await keepDamaged(file).catch(() => undefined);
      return empty;
    }
  };

  return {
    read,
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
