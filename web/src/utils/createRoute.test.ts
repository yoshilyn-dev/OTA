import { expect, it } from 'vitest';

import { createRoute } from './createRoute';

import type { RouteSchema } from '~shared/board';
import { USUAL_STEPS as steps } from '~shared/steps';

it('gives a second one a number', () => {
  const add = (routes: RouteSchema[]) => [
    ...routes,
    createRoute('empty', { steps, routes }),
  ];
  const routes = add(add(add([])));
  expect(routes.map(({ name }) => name)).toEqual([
    ...['New route', 'New route 2', 'New route 3'],
  ]);
  expect(new Set(routes.map(({ id }) => id)).size).toBe(3);
});
