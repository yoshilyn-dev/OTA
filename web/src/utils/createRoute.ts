import type { FlowSchema, RouteSchema } from '~shared/board';
import { draftRoute } from '~shared/routes/draftRoute';

export type Draft = Parameters<typeof draftRoute>[0];

/** A second one of the same kind gets a number, so you can tell them apart. */
export const createRoute = (
  draft: Draft,
  flow: Pick<FlowSchema, 'steps' | 'routes'>
): RouteSchema => {
  const route = draftRoute(draft, flow);
  const taken = new Set(flow.routes.map(({ name }) => name));
  let { name } = route;
  for (let i = 2; taken.has(name); i += 1) name = `${route.name} ${i}`;
  return { ...route, name };
};
