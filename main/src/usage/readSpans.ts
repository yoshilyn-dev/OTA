import { z } from 'zod';

import type { UsageSchema } from '~shared/contract';

const spanSchema = z
  .object({
    utilization: z.number(),
    resets_at: z.iso.datetime({ offset: true }),
  })
  .transform((span) => ({
    used: span.utilization,
    until: Date.parse(span.resets_at),
  }))
  .nullish()
  .catch(null);
const usageSchema = z.object({
  rate_limits: z.object({ five_hour: spanSchema, seven_day: spanSchema }),
});

export const readSpans = (usage: unknown): UsageSchema['limits'] => {
  const limits = usageSchema.safeParse(usage).data?.rate_limits;
  return { five: limits?.five_hour ?? null, week: limits?.seven_day ?? null };
};
