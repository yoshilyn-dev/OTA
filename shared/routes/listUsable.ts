import type { FlowSchema, RouteSchema } from '../board';

import { listProblems } from './listProblems';

/** The routes that are finished. Tickets only take these. */
export const listUsable = ({
  routes,
  steps,
}: Pick<FlowSchema, 'routes' | 'steps'>): RouteSchema[] =>
  routes.filter((route) => !listProblems(route, steps).length);
