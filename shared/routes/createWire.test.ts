import { expect, it } from 'vitest';

import { USUAL_STEPS } from '../steps';

import { createWire } from './createWire';

it('asks you first when somebody else hands on to a commit', () => {
  const steps = [
    ...USUAL_STEPS,
    { id: 'ship', name: 'Ship', kind: 'commit', share: 'split' } as const,
  ];
  const ask = (from: string, to: string) => createWire({ from, to }, steps).ask;
  expect(ask('doing/ann', 'ship/dan')).toBe(true);
  expect(ask('start', 'ship/dan')).toBe(false);
  expect(ask('doing/ann', 'review/bob')).toBe(false);
});
