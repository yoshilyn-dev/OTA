import { readSpans } from '../usage/readSpans';

import type { Limit } from './readLimit';

export const readUsage = (usage: unknown): Limit | null => {
  const { five, week } = readSpans(usage);
  const span = week && week.used >= 100 ? week : five;
  return span && { used: span.used / 100, until: span.until };
};
