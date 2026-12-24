import { expect, it } from 'vitest';

import { moveStep } from './moveStep';

import { USUAL_STEPS } from '~shared/steps';

const move = (id: string, by: -1 | 1) =>
  moveStep(USUAL_STEPS, id, by).map((step) => step.id);

it('changes places with the one beside it', () => {
  expect(move('todo', 1)).toEqual(['spec', 'doing', 'todo', 'review']);
  expect(move('todo', -1)).toEqual(['todo', 'spec', 'doing', 'review']);
});
it('stays where it is at the ends', () => {
  expect(moveStep(USUAL_STEPS, 'spec', -1)).toBe(USUAL_STEPS);
  expect(moveStep(USUAL_STEPS, 'review', 1)).toBe(USUAL_STEPS);
});
