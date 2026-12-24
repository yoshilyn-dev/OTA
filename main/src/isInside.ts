import { resolve, sep } from 'node:path';

const toKey = (path: string) => {
  const key = resolve(path).toLowerCase();
  return key.endsWith(sep) ? key : key + sep;
};

export const isInside = (path: string, folder: string): boolean =>
  toKey(path).startsWith(toKey(folder));
