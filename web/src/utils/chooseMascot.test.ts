import { describe, expect, it } from 'vitest';

import { chooseMascot } from './chooseMascot';

import type { FlowSchema } from '~shared/board';
import { USUAL_STEPS } from '~shared/steps';

const blocks = [
  { agent: 'backend', step: 'doing' },
  { agent: 'reader', step: 'review' },
];
const flow: Pick<FlowSchema, 'mascots' | 'routes' | 'steps'> = {
  steps: USUAL_STEPS,
  routes: [{ id: 'a', name: 'A', about: '', blocks, wires: [] }],
  mascots: { backend: 'painter', reader: 'wizard', waiting: 'constructor' },
};

describe('chooseMascot', () => {
  it('uses the one you picked', () => {
    expect(chooseMascot('backend', flow)).toBe('painter');
  });
  it('dresses an unknown one for its step', () => {
    expect(chooseMascot('reader', flow)).toBe('reviewer');
  });
  it('is plain Claude for anybody else', () => {
    expect(chooseMascot('waiting', flow)).toBe('claude');
    expect(chooseMascot('backend', undefined)).toBe('claude');
  });
});
