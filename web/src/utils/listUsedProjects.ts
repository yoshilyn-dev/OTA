import { nameFolder } from './nameFolder';

import type { UsageSchema } from '~shared/contract';

export type UsedProject = { path: string; name: string; tokens: number };

const nameWithParent = (path: string) =>
  path.split(/[\\/]/).filter(Boolean).slice(-2).join('/');

/** Biggest first. Two folders with the same name also say where they are. */
export const listUsedProjects = (days: UsageSchema['days']): UsedProject[] => {
  const all = new Map<string, number>();
  for (const { projects } of days) {
    for (const [path, tokens] of Object.entries(projects)) {
      all.set(path, (all.get(path) ?? 0) + tokens);
    }
  }
  const names = Map.groupBy(all.keys(), nameFolder);
  return [...all]
    .map(([path, tokens]) => {
      const name = nameFolder(path);
      const isAlone = names.get(name)?.length === 1;
      return { path, tokens, name: isAlone ? name : nameWithParent(path) };
    })
    .sort((a, b) => b.tokens - a.tokens);
};
