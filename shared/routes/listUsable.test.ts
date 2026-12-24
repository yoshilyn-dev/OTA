import { expect, it } from 'vitest';

import { USUAL_STEPS as steps } from '../steps';

import { addBlock } from './addBlock';
import { draftRoute } from './draftRoute';
import { listUsable } from './listUsable';

it('keeps the routes that are finished', () => {
  const empty = draftRoute('empty', { steps, routes: [] });
  const whole = addBlock(empty, { step: 'doing', agent: 'backend' }, steps);
  expect(listUsable({ steps, routes: [empty, whole] })).toEqual([whole]);
});
