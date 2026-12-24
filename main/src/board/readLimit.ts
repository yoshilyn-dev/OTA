import { z } from 'zod';

const limitSchema = z.object({
  status: z.string(),
  resetsAt: z.number().optional(),
  rateLimitType: z.string().optional(),
  utilization: z.number().optional(),
  unifiedWindows: z
    .object({
      five_hour: z.object({ utilization: z.number(), resetsAt: z.number() }),
    })
    .optional()
    .catch(undefined),
});

export type Limit = { used: number; until: number };

export const readLimit = (info: unknown): Limit | null => {
  const { data } = limitSchema.safeParse(info);
  if (!data) return null;
  const { status, resetsAt = 0, unifiedWindows, utilization } = data;
  const { rateLimitType: type } = data;
  if (status === 'rejected') {
    // Only one model is used up, and others can go on.
    if (type?.startsWith('seven_day_')) return null;
    return { used: 1, until: resetsAt * 1000 };
  }
  const now = unifiedWindows?.five_hour;
  if (now) return { used: now.utilization, until: now.resetsAt * 1000 };
  if (type !== 'five_hour' || utilization === undefined) return null;
  return { used: utilization, until: resetsAt * 1000 };
};
