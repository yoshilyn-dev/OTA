import { expect, it } from 'vitest';

import { nameStep } from './nameStep';

import { USUAL_STEPS } from '~shared/steps';

it('names the column a ticket stands in', () => {
  expect(nameStep('doing', USUAL_STEPS)).toBe('In progress');
  expect(nameStep('done', USUAL_STEPS)).toBe('Done');
  expect(nameStep('removed', USUAL_STEPS)).toBe('Spec');
});
