import type { RouteSchema, StepSchema } from '~shared/board';
import { addBlock } from '~shared/routes/addBlock';
import { removeBlock } from '~shared/routes/removeBlock';
import { toBlockId } from '~shared/routes/toBlockId';

/** Null is the bench. */
type Move = { agent: string; from: string | null; to: string | null };

export const moveBlock = (
  route: RouteSchema,
  { agent, from, to }: Move,
  steps: StepSchema[]
): RouteSchema => {
  if (from === to) return route;
  const left = from
    ? removeBlock(route, toBlockId({ step: from, agent }))
    : route;
  return to ? addBlock(left, { step: to, agent }, steps) : left;
};
