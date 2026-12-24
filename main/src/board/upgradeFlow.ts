import { z } from 'zod';

import type { BlockSchema, RouteSchema, StepSchema } from '~shared/board';
import { addBlock } from '~shared/routes/addBlock';
import { draftRoute } from '~shared/routes/draftRoute';
import { readBlockId } from '~shared/routes/readBlockId';
import { DONE, USUAL_STEPS } from '~shared/steps';

const placesSchema = z.array(z.object({ agent: z.string(), step: z.string() }));
const oldFlowSchema = z.looseObject({
  places: placesSchema,
  share: z.enum(['split', 'turns']),
  askAfter: z.array(z.string()),
  rounds: z.number(),
});

export const FIRST_LIMITS = { mostRuns: 10, mostTokens: 1_000_000 };

/** Wires everybody up in the order of the columns, and asks after the spec. */
export const wireUp = (
  blocks: BlockSchema[],
  steps: StepSchema[],
  { askAfter = ['spec'], rounds = 3 } = {}
): RouteSchema => {
  const ids = steps.map(({ id }) => id);
  const route = [...blocks]
    .sort((a, b) => ids.indexOf(a.step) - ids.indexOf(b.step))
    .reduce(
      (before, block) => addBlock(before, block, steps),
      draftRoute('feature', { steps, routes: [] })
    );
  const wires = route.wires.map((wire) => {
    const isAsked = askAfter.includes(readBlockId(wire.from).step);
    const ask = wire.ask || (isAsked && wire.to !== DONE);
    return { ...wire, ask: wire.when === 'done' && ask, most: rounds };
  });
  return { ...route, wires };
};

/** Before there were routes, everybody only stood on one of four steps. */
export const upgradeFlow = (saved: unknown): unknown => {
  const { data: old } = oldFlowSchema.safeParse(saved);
  if (!old) return saved;
  const { places, share, askAfter, rounds, ...rest } = old;
  const steps = USUAL_STEPS.map((step) =>
    step.kind === 'build' ? { ...step, share } : step
  );
  const route = wireUp(places, steps, { askAfter, rounds });
  return { ...FIRST_LIMITS, ...rest, steps, routes: [route] };
};
