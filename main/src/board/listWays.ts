import type {
  FlowSchema,
  KindSchema,
  RouteSchema,
  TicketSchema,
} from '~shared/board';
import { findKind } from '~shared/routes/findKind';
import { listUsable } from '~shared/routes/listUsable';
import { readBlockId } from '~shared/routes/readBlockId';
import { toBlockId } from '~shared/routes/toBlockId';
import { DONE, START } from '~shared/steps';

export type Rules = Pick<
  FlowSchema,
  'steps' | 'routes' | 'mostRuns' | 'mostTokens'
>;
export type Way = {
  key: string;
  route: string;
  /** A block id, a step with nobody after the slash, or `done`. */
  to: string;
  ask: boolean;
  hint: string;
};

export const findRoute = (flow: Rules, id: string): RouteSchema | undefined =>
  flow.routes.find((route) => route.id === id) ??
  listUsable(flow)[0] ??
  flow.routes[0];

export const listFrom = (
  { steps }: Pick<Rules, 'steps'>,
  route: RouteSchema,
  from: string
): Way[] => {
  const wires = route.wires.filter(
    (wire) => wire.when === 'done' && wire.from === from
  );
  const all = wires.map(({ to, ask, hint }): Way => {
    const { step } = readBlockId(to);
    const isTurns = steps.find(({ id }) => id === step)?.share === 'turns';
    const isShared = wires.some(
      (one) => one.to !== to && readBlockId(one.to).step === step
    );
    const goal = isTurns && isShared ? `${step}/` : to;
    return { key: goal, route: route.id, to: goal, ask, hint };
  });
  const asks = new Set(all.filter(({ ask }) => ask).map(({ to }) => to));
  return all
    .filter(({ to }, i) => all.findIndex((way) => way.to === to) === i)
    .map((way) => ({ ...way, ask: asks.has(way.to) }));
};

/** Where a ticket can go from here. The agent picks when there are more. */
export const listWays = (
  flow: Rules,
  { route: id, step, agent }: Pick<TicketSchema, 'route' | 'step' | 'agent'>
): Way[] => {
  const at = toBlockId({ step, agent: agent ?? '' });
  const usable = listUsable(flow);
  const route = findRoute(flow, id);
  if (id || usable.length < 2) return route ? listFrom(flow, route, at) : [];
  const isCommit = (to: string) =>
    findKind(flow.steps, readBlockId(to).step) === 'commit';
  return usable.flatMap((each) => {
    const isOnIt = each.blocks.some((block) => toBlockId(block) === at);
    return listFrom(flow, each, isOnIt ? at : START).map((way) => ({
      ...way,
      key: `${each.id}: ${way.to}`,
      // An agent picks this route, so nobody has said yes to a commit yet.
      ask: way.ask || isCommit(way.to),
    }));
  });
};

/** What an agent does there: whoever has nobody after them does it all. */
export const findJob = (
  { steps }: Pick<Rules, 'steps'>,
  step: string,
  ways: Way[]
): KindSchema => {
  const kind = findKind(steps, step) ?? 'task';
  const isLast = ways.every(({ to }) => to === DONE);
  return isLast && (kind === 'spec' || kind === 'split') ? 'task' : kind;
};
