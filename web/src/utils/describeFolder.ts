import type { ProjectSchema } from '~shared/contract';

export const describeFolder = ({
  branch,
  changed,
  trusted,
}: Pick<ProjectSchema, 'branch' | 'changed' | 'trusted'>): string => {
  if (!trusted) return 'Not trusted yet';
  if (branch === null && changed === null) return 'Not using git';
  const plural = changed === 1 ? '' : 's';
  const files = changed
    ? `${changed} changed file${plural}`
    : 'nothing changed';
  if (branch) return `On ${branch}, ${files}`;
  return changed ? files : 'Nothing changed';
};
