import { z } from 'zod';

import type { Limit } from './readLimit';

const spanSchema = z
  .object({
    utilization: z.number(),
    resets_at: z.iso.datetime({ offset: true }),
  })
  .nullish()
  .catch(null);
const usageSchema = z.object({
  rate_limits: z.object({ five_hour: spanSchema, seven_day: spanSchema }),
});

export const readUsage = (usage: unknown): Limit | null => {
  const { data } = usageSchema.safeParse(usage);
  if (!data) return null;
  const { five_hour: now, seven_day: week } = data.rate_limits;
  const span = week && week.utilization >= 100 ? week : now;
  if (!span) return null;
  return { used: span.utilization / 100, until: Date.parse(span.resets_at) };
};
