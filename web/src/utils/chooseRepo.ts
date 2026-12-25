import type { RepoSchema } from '~shared/contract';

/** The one you had open, or else the first with something to commit. */
export const chooseRepo = (
  repos: RepoSchema[],
  last: string | undefined
): string => {
  const chosen =
    repos.find(({ folder }) => folder === last) ??
    repos.find(({ folder }) => folder === '') ??
    repos.find(({ changed }) => changed > 0) ??
    repos[0];
  return chosen?.folder ?? '';
};
