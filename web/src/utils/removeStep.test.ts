import { expect, it } from 'vitest';

import { moveBlock } from './moveBlock';
import { removeStep } from './removeStep';

import type { FlowSchema } from '~shared/board';
import { draftRoute } from '~shared/routes/draftRoute';
import { listProblems } from '~shared/routes/listProblems';
import { USUAL_STEPS as steps } from '~shared/steps';

it('takes everybody on it off all routes, and wires up who is left', () => {
  const route = [
    ['translator', 'spec'],
    ['backend', 'doing'],
    ['frontend', 'doing'],
    ['reviewer', 'review'],
  ].reduce(
    (now, [agent = '', to = '']) =>
      moveBlock(now, { agent, from: null, to }, steps),
    draftRoute('empty', { steps, routes: [] })
  );
  const flow = { steps, routes: [route, { ...route, id: 'b' }] } as FlowSchema;
  const next = removeStep(flow, 'doing');
  expect(next.steps.map(({ id }) => id)).toEqual(['spec', 'todo', 'review']);
  for (const one of next.routes) {
    expect(one.blocks.map(({ agent }) => agent)).toEqual([
      ...['translator', 'reviewer'],
    ]);
    expect(listProblems(one, next.steps)).toEqual([]);
  }
});
