import { expect, it } from 'vitest';

import { namePastStep } from './namePastStep';

import { USUAL_STEPS } from '~shared/steps';

it('names the step a ticket was on, also when it is gone by now', () => {
  expect(namePastStep('doing', USUAL_STEPS)).toBe('In progress');
  expect(namePastStep('done', USUAL_STEPS)).toBe('Done');
  expect(namePastStep('try-out', USUAL_STEPS)).toBe('Try out');
});
