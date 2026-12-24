import { describe, expect, it } from 'vitest';

import { chooseMascot } from './chooseMascot';

import type { FlowSchema } from '~shared/board';

const flow: Pick<FlowSchema, 'mascots' | 'places'> = {
  places: [
    { agent: 'backend', step: 'doing' },
    { agent: 'reader', step: 'review' },
  ],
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
