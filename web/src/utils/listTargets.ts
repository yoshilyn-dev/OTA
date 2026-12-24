import type { RouteSchema, StepSchema, WireSchema } from '~shared/board';
import { checkWire } from '~shared/routes/checkWire';
import { toBlockId } from '~shared/routes/toBlockId';
import { DONE } from '~shared/steps';

type Targets = {
  open: string[];
  /** Everybody else that is not wired yet, and why not. */
  shut: { to: string; problem: string }[];
};

export const listTargets = (
  route: RouteSchema,
  { from, when }: Pick<WireSchema, 'from' | 'when'>,
  steps: StepSchema[]
): Targets => {
  const wired = route.wires
    .filter((wire) => wire.from === from)
    .map(({ to }) => to);
  const order = steps.map(({ id }) => id);
  const ends = [
    ...route.blocks
      .toSorted((a, b) => order.indexOf(a.step) - order.indexOf(b.step))
      .map(toBlockId),
    ...(when === 'done' ? [DONE] : []),
  ].filter((to) => to !== from && !wired.includes(to));
  const checked = ends.map((to) => ({
    to,
    problem: checkWire(route, { from, to, when }, steps)?.problem,
  }));
  return {
    open: checked.filter(({ problem }) => !problem).map(({ to }) => to),
    shut: checked.flatMap(({ to, problem }) =>
      problem ? [{ to, problem }] : []
    ),
  };
};
