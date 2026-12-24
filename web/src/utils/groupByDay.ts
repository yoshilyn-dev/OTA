import { nameDay } from './nameDay';

import type { ChatSummarySchema } from '~shared/contract';

export const groupByDay = (
  chats: ChatSummarySchema[],
  now: number,
  limit: number
): { day: string; chats: ChatSummarySchema[] }[] => {
  const newest = chats
    .toSorted((a, b) => b.lastUsed - a.lastUsed)
    .slice(0, limit);
  const days = Map.groupBy(newest, ({ lastUsed }) => nameDay(lastUsed, now));
  return [...days].map(([day, chats]) => ({ day, chats }));
};
