import { DONE, START } from './steps';

/** An id nobody else has, made from a name. */
export const toSlug = (name: string, taken: string[]): string => {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 36)
      .replace(/^-+|-+$/g, '') || 'new';
  const all = new Set([START, DONE, ...taken]);
  let next = slug;
  for (let i = 2; all.has(next); i += 1) next = `${slug}-${i}`;
  return next;
};
