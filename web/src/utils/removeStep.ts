import type { FlowSchema } from '~shared/board';
import { removeBlock } from '~shared/routes/removeBlock';
import { toBlockId } from '~shared/routes/toBlockId';

/** Whoever works there goes back to the bench, on every route. */
export const removeStep = (flow: FlowSchema, id: string): FlowSchema => ({
  ...flow,
  steps: flow.steps.filter((step) => step.id !== id),
  routes: flow.routes.map((route) =>
    route.blocks
      .filter(({ step }) => step === id)
      .map(toBlockId)
      .reduce(removeBlock, route)
  ),
});
