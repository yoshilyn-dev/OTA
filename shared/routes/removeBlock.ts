import type { RouteSchema } from '../board';
import { DONE, START } from '../steps';

import { toBlockId } from './toBlockId';

/** Whoever would be cut off goes on to whoever came after. */
export const removeBlock = (route: RouteSchema, id: string): RouteSchema => {
  const blocks = route.blocks.filter((block) => toBlockId(block) !== id);
  if (blocks.length === route.blocks.length) return route;
  const rest = route.wires.filter(({ from, to }) => from !== id && to !== id);
  if (!blocks.length) return { ...route, blocks, wires: [] };
  const forward = route.wires.filter(({ when }) => when === 'done');
  const left = rest.filter(({ when }) => when === 'done');
  const bridges = forward
    .filter(({ to }) => to === id)
    .flatMap((into) =>
      forward
        .filter(({ from }) => from === id)
        .map((out) => ({
          ...out,
          from: into.from,
          ask: (into.ask || out.ask) && into.from !== START && out.to !== DONE,
          hint: into.hint || out.hint,
        }))
    )
    .filter(
      ({ from, to }) =>
        !left.some((one) => one.from === from) ||
        !left.some((one) => one.to === to)
    );
  return { ...route, blocks, wires: [...rest, ...bridges] };
};
