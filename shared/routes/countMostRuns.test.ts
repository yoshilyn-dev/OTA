import { describe, expect, it } from 'vitest';

import type { WireSchema } from '../board';
import { USUAL_STEPS } from '../steps';

import { countMostRuns } from './countMostRuns';
import { createWire } from './createWire';

const wire = (from: string, to: string, when?: WireSchema['when']) =>
  createWire({ from, to, when }, USUAL_STEPS);
const line = [
  wire('start', 'doing/bob'),
  wire('doing/bob', 'review/dan'),
  wire('review/dan', 'done'),
];
const count = (wires: WireSchema[], most = 99) =>
  countMostRuns({ wires }, most);

describe('countMostRuns', () => {
  it('counts the longest way', () => {
    expect(count(line)).toBe(2);
    expect(count([...line, wire('start', 'review/dan')])).toBe(2);
    expect(count([])).toBe(0);
  });
  it('adds every time work can be sent back', () => {
    const back = wire('review/dan', 'doing/bob', 'failed');
    expect(count([...line, back])).toBe(8);
    expect(count([...line, back], 5)).toBe(5);
  });
  it('counts one builder per ticket, not all of them', () => {
    const two = [
      ...[...line, wire('start', 'doing/eve')],
      wire('doing/eve', 'review/dan'),
      wire('review/dan', 'doing/bob', 'failed'),
      wire('review/dan', 'doing/eve', 'failed'),
    ];
    expect(count(two)).toBe(8);
    expect(count([...two, wire('doing/bob', 'doing/eve')])).toBe(3 + 9 + 6);
  });
  it('gives the limit itself when the wires go round', () => {
    expect(count([...line, wire('review/dan', 'doing/bob')], 10)).toBe(10);
  });
});
