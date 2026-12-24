import type { RouteSchema, StepSchema, WireSchema } from '../board';
import { DONE, START } from '../steps';

import { findCircle } from './findCircle';
import { findKind } from './findKind';
import { listReach } from './listReach';
import { nameBlock } from './nameBlock';
import { readBlockId } from './readBlockId';

type Refused = {
  /** In words for the user. */
  problem: string;
  /** The blocks to point at. */
  blocks: string[];
};

/** Why this wire can't be added. Null when it can. */
export const checkWire = (
  { wires }: Pick<RouteSchema, 'wires'>,
  wire: Pick<WireSchema, 'from' | 'to' | 'when'>,
  steps: StepSchema[]
): Refused | null => {
  const { from, to, when } = wire;
  const ends = [from, to];
  const kindOf = (id: string) => findKind(steps, readBlockId(id).step);
  if (from === DONE || to === START || (from === START && to === DONE)) {
    return { problem: 'Somebody has to work on it.', blocks: ends };
  }
  if (wires.some((one) => one.from === from && one.to === to)) {
    return { problem: 'There is a wire between them already.', blocks: ends };
  }
  const forward = wires.filter((one) => one.when === 'done');
  if (when === 'failed') {
    const isOdd = to === DONE || to === from;
    if (kindOf(from) !== 'check' || isOdd) {
      return {
        problem: 'Only a check can send work back, to somebody else.',
        blocks: ends,
      };
    }
    if (kindOf(to) === 'commit') {
      const problem = 'Send it back to whoever builds, not to a commit.';
      return { problem, blocks: ends };
    }
  } else {
    const circle = findCircle(forward, wire);
    if (circle) {
      const names = [from, ...circle].map(nameBlock).join(' → ');
      const problem = `That goes round in a circle: ${names}. Only “sent back” wires go back.`;
      return { problem, blocks: circle };
    }
  }
  const { step } = readBlockId(to);
  const isOtherStart = (one: WireSchema) =>
    one.from === START && readBlockId(one.to).step !== step;
  if (from === START && forward.some(isOtherStart)) {
    const problem = 'New tickets can only start in one column.';
    return { problem, blocks: ends };
  }

  const next = when === 'done' ? [...forward, wire] : forward;
  const splits = next
    .filter((one) => kindOf(one.from) === 'split' && one.to !== DONE)
    .map((one) => one.from);
  for (const split of splits) {
    const before = [...listReach(next, split, true)];
    const other = before.find((id) => id !== split && splits.includes(id));
    if (other) {
      const problem = `${nameBlock(other)} and ${nameBlock(split)} would both split the work, and that adds up fast.`;
      return { problem, blocks: [other, split] };
    }
    const isBack = (one: Pick<WireSchema, 'to' | 'when'>) =>
      one.when === 'failed' && before.includes(one.to);
    const back = [...wires, wire].find(isBack);
    if (back) {
      const problem = `Work can’t be sent back to ${nameBlock(back.to)}: ${nameBlock(split)} would split it all over again.`;
      return { problem, blocks: [back.to, split] };
    }
  }
  return null;
};
