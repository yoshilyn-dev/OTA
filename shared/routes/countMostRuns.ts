import type { RouteSchema, WireSchema } from '../board';
import { DONE, START } from '../steps';

import { findCircle } from './findCircle';
import { listReach } from './listReach';

/** The most blocks on a way between these two, both included. */
const measure = (wires: WireSchema[], from: string, goal: string) => {
  const known = new Map([[goal, 1]]);
  const walk = (at: string): number => {
    const length = known.get(at);
    if (length !== undefined) return length;
    const rest = wires.filter((wire) => wire.from === at);
    const longest = Math.max(
      ...rest.map(({ to }) => 1 + walk(to)),
      Number.NEGATIVE_INFINITY
    );
    known.set(at, longest);
    return longest;
  };
  return Math.max(0, walk(from));
};

/** How many agent runs one ticket can take, before it stops for you. */
export const countMostRuns = (
  { wires }: Pick<RouteSchema, 'wires'>,
  mostRuns: number
): number => {
  const forward = wires.filter(({ when }) => when === 'done');
  if (forward.some((wire) => findCircle(forward, wire))) return mostRuns;
  const failed = wires.filter(({ when }) => when === 'failed');
  const loops = [...new Set(failed.map(({ from }) => from))].map((check) => {
    const own = failed.filter(({ from }) => from === check);
    const runs = own.map(({ to, most }) => {
      const round = measure(forward, to, check);
      return most * (round || Math.max(0, measure(forward, to, DONE) - 1));
    });
    // Work goes back to its own builder, unless it can change hands on the way.
    const isShared = own.some(({ to }) => {
      const after = listReach(forward, to);
      return own.some((one) => one.to !== to && after.has(one.to));
    });
    return isShared
      ? runs.reduce((sum, each) => sum + each, 0)
      : Math.max(...runs);
  });
  const once = Math.max(0, measure(forward, START, DONE) - 2);
  return Math.min(
    loops.reduce((sum, runs) => sum + runs, once),
    mostRuns
  );
};
