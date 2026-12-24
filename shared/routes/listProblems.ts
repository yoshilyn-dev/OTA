import type { RouteSchema, StepSchema } from '../board';
import { DONE, START } from '../steps';

import { checkWire } from './checkWire';
import { listReach } from './listReach';
import { nameBlock } from './nameBlock';
import { toBlockId } from './toBlockId';

/** Why a route can't be used yet, in words for the user. */
export const listProblems = (
  { blocks, wires }: Pick<RouteSchema, 'blocks' | 'wires'>,
  steps: StepSchema[]
): string[] => {
  if (!blocks.length) return ['Nobody works on this route yet.'];
  const forward = wires.filter(({ when }) => when === 'done');
  if (!forward.some(({ from }) => from === START)) {
    return ['Draw a wire from You to whoever starts.'];
  }
  const ids = blocks.map(toBlockId);
  const known = new Set([START, DONE, ...ids]);
  if (wires.some(({ from, to }) => !known.has(from) || !known.has(to))) {
    return ['A wire leads to somebody who is not on this route.'];
  }
  const wrong = wires
    .map((wire) => {
      const others = wires.filter((one) => one !== wire);
      return checkWire({ wires: others }, wire, steps)?.problem;
    })
    .find((problem) => problem);
  const led = listReach(wires, START);
  const home = listReach(forward, DONE, true);
  return [
    ...(wrong ? [wrong] : []),
    ...ids
      .filter((id) => !led.has(id))
      .map((id) => `Nothing leads to ${nameBlock(id)}.`),
    ...ids
      .filter((id) => !home.has(id))
      .map((id) => `${nameBlock(id)} has no way to Done.`),
  ];
};
