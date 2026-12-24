import type { WireSchema } from '../board';

type Ends = Pick<WireSchema, 'from' | 'to'>;

/** Everything these wires lead to from there, or to there when walked back. */
export const listReach = (
  wires: Ends[],
  start: string,
  isBack = false
): Set<string> => {
  const found = new Set([start]);
  for (const at of found) {
    for (const { from, to } of wires) {
      if ((isBack ? to : from) === at) found.add(isBack ? from : to);
    }
  }
  return found;
};
