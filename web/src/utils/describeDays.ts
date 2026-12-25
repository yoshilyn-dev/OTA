import { formatTokens } from './formatTokens';
import type { UsedProject } from './listUsedProjects';
import { placeDay } from './placeDay';

import type { UsageSchema } from '~shared/contract';

export const describeDays = (
  days: UsageSchema['days'],
  now: number,
  project?: UsedProject
): string => {
  const all = days.reduce((sum, { tokens }) => sum + tokens, 0);
  if (!all) return 'No tokens in these days.';
  if (project) {
    const part = formatTokens(project.tokens);
    return `${project.name}: ${part} of ${formatTokens(all)} tokens`;
  }
  const busiest = days.reduce((a, b) => (b.tokens > a.tokens ? b : a));
  return `${formatTokens(all)} tokens, busiest ${placeDay(busiest.day, now)}`;
};
