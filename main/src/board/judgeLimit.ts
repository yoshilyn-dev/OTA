import type { Limit } from './readLimit';

import type { LimitSchema } from '~shared/board';

const NEAR = 10;

export const judgeLimit = (
  limit: Limit | null,
  pauseAt: number,
  pastUntil: number,
  now: number
): LimitSchema | null => {
  if (!limit || limit.until < now) return null;
  const { until } = limit;
  const used = Math.round(limit.used * 100);
  if (limit.used >= 1) return { used, until, state: 'full' };
  if (used >= pauseAt) {
    return { used, until, state: pastUntil > now ? 'past' : 'resting' };
  }
  return used >= pauseAt - NEAR ? { used, until, state: 'near' } : null;
};
