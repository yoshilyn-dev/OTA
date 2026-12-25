import { isDeepStrictEqual } from 'node:util';

import type { SavedTicket } from './savedBoard';

const listSeen = ({
  step,
  state,
  need,
  problem,
  title,
  checks,
}: SavedTicket) => [step, state, need, problem, title, checks];

/** The board shows what changed last first, so what you can't see is no change. */
export const markChanged = (
  before: SavedTicket[],
  now: SavedTicket[],
  at: number
): SavedTicket[] => {
  if (before === now) return now;
  const known = new Map(before.map((ticket) => [ticket.id, ticket]));
  return now.map((ticket) => {
    const was = known.get(ticket.id);
    const isSame =
      was === ticket ||
      (was && isDeepStrictEqual(listSeen(was), listSeen(ticket)));
    return isSame ? ticket : { ...ticket, changedAt: at };
  });
};
