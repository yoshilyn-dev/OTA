import { describe, expect, it } from 'vitest';

import { describeSteps } from './describeSteps';
import type { StepItem } from './groupSteps';

const step = (state: StepItem['state']): StepItem => ({
  id: state,
  kind: 'step',
  label: 'Read',
  detail: '',
  state,
});

describe('describeSteps', () => {
  it('counts them', () => {
    expect(describeSteps([step('done')])).toBe('1 step');
    expect(describeSteps([step('done'), step('done')])).toBe('2 steps');
  });
  it('mentions the ones that failed', () => {
    expect(describeSteps([step('done'), step('failed')])).toBe(
      '2 steps, 1 failed'
    );
  });
});
