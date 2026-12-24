import type { FlowSchema, RouteSchema } from '~shared/board';

export const putRoute = (flow: FlowSchema, route: RouteSchema): FlowSchema => ({
  ...flow,
  routes: flow.routes.map((one) => (one.id === route.id ? route : one)),
});
