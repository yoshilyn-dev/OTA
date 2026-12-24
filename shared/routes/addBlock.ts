import type {
  BlockSchema,
  RouteSchema,
  StepSchema,
  WireSchema,
} from '../board';
import { DONE, START } from '../steps';

import { createWire } from './createWire';
import { listReach } from './listReach';
import { readBlockId } from './readBlockId';
import { toBlockId } from './toBlockId';

/** Puts somebody on a step and wires them in, so the route keeps working. */
export const addBlock = (
  route: RouteSchema,
  block: BlockSchema,
  steps: StepSchema[]
): RouteSchema => {
  const id = toBlockId(block);
  const { wires } = route;
  if (route.blocks.some((one) => toBlockId(one) === id)) return route;
  const blocks = [...route.blocks, block];

  const mate = route.blocks.find(({ step }) => step === block.step);
  if (mate) {
    const same = toBlockId(mate);
    const swap = (end: string) => (end === same ? id : end);
    const copied = wires
      .filter(({ from, to }) => from === same || to === same)
      .map((one) => ({ ...one, from: swap(one.from), to: swap(one.to) }));
    return { ...route, blocks, wires: [...wires, ...copied] };
  }

  const findPlace = (end: string) => {
    if (end === START) return -1;
    if (end === DONE) return steps.length;
    return steps.findIndex((step) => step.id === readBlockId(end).step);
  };
  const here = findPlace(id);
  const kind = steps[here]?.kind;
  const isAcross = ({ from, to, when }: WireSchema) =>
    when === 'done' && findPlace(from) < here && findPlace(to) > here;
  const forward = wires.filter(({ when }) => when === 'done');
  const across: WireSchema[] = route.blocks.length
    ? []
    : [createWire({ from: START, to: DONE }, steps)];
  for (const one of wires.filter(isAcross)) {
    const all = [...across, one];
    // Work can run against the columns, so not every wire can go past here.
    const isRound = all.some(({ to }) => {
      const reach = listReach(forward, to);
      return all.some(({ from }) => reach.has(from));
    });
    if (!isRound) across.push(one);
  }
  const before = [...new Set(across.map(({ from }) => from))];
  const after = [...new Set(across.map(({ to }) => to))];
  const isAsked = (from: string) =>
    across.some((one) => one.from === from && one.ask);
  const join = (from: string, to: string) =>
    createWire({ from, to, when: 'failed' }, steps);

  const findNearest = (wanted: StepSchema['kind'], places: number[]) => {
    const place = places.find(
      (at) =>
        steps[at]?.kind === wanted &&
        route.blocks.some(({ step }) => step === steps[at]?.id)
    );
    return route.blocks
      .filter(({ step }) => place !== undefined && step === steps[place]?.id)
      .map(toBlockId);
  };
  const left = steps.map((_, at) => at).slice(0, Math.max(0, here));
  const right = steps.map((_, at) => at).slice(here + 1);
  const backs = [
    ...(kind === 'check'
      ? findNearest('build', left.reverse()).map((to) => join(id, to))
      : []),
    ...(kind === 'build'
      ? findNearest('check', right)
          .filter(
            (from) =>
              !wires.some((one) => one.from === from && one.when === 'failed')
          )
          .map((from) => join(from, id))
      : []),
  ];
  return {
    ...route,
    blocks,
    wires: [
      ...wires.filter((one) => !across.includes(one)),
      ...before.map((from) => {
        const wire = createWire({ from, to: id }, steps);
        return { ...wire, ask: wire.ask || isAsked(from) };
      }),
      ...after.map((to) => createWire({ from: id, to }, steps)),
      ...backs,
    ],
  };
};
