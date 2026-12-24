import { describe, expect, it } from 'vitest';

import type { StepSchema, WireSchema } from '../board';
import { USUAL_STEPS } from '../steps';

import { checkWire } from './checkWire';
import { createWire } from './createWire';

const steps: StepSchema[] = [
  ...USUAL_STEPS,
  { id: 'plan', name: 'Plan', kind: 'split', share: 'split' },
];
const wire = (from: string, to: string, when: WireSchema['when'] = 'done') =>
  createWire({ from, to, when }, steps);
const wires = [
  wire('start', 'spec/ann'),
  wire('spec/ann', 'todo/max'),
  wire('todo/max', 'doing/bob'),
  wire('doing/bob', 'review/dan'),
  wire('review/dan', 'done'),
];
const check = (...added: Parameters<typeof wire>) =>
  checkWire({ wires }, wire(...added), steps);

describe('checkWire', () => {
  it('lets work go on, and back after a check', () => {
    expect(check('review/dan', 'doing/eve')).toBeNull();
    expect(check('spec/ann', 'review/dan')).toBeNull();
    expect(check('review/dan', 'doing/bob', 'failed')).toBeNull();
  });
  it('shows the circle a wire would close', () => {
    const { problem, blocks } = check('review/dan', 'spec/ann') ?? {};
    expect(problem).toContain('Dan → Ann → Max → Bob → Dan');
    expect(blocks).toEqual([
      ...['spec/ann', 'todo/max', 'doing/bob', 'review/dan'],
    ]);
    expect(check('doing/bob', 'doing/bob')?.problem).toContain('circle');
  });
  it('lets only a check send work back', () => {
    expect(check('doing/bob', 'spec/ann', 'failed')?.problem).toContain(
      'Only a check'
    );
    expect(check('review/dan', 'done', 'failed')).not.toBeNull();
    expect(check('review/dan', 'review/dan', 'failed')).not.toBeNull();
  });
  it('never splits the same work twice', () => {
    expect(check('review/dan', 'todo/max', 'failed')?.problem).toContain(
      'split it all over again'
    );
    expect(check('review/dan', 'spec/ann', 'failed')?.blocks).toEqual([
      ...['spec/ann', 'todo/max'],
    ]);
    const more = [...wires, wire('plan/kim', 'todo/max')];
    const second = wire('spec/ann', 'plan/kim');
    expect(checkWire({ wires: more }, second, steps)?.problem).toContain(
      'would both split'
    );
  });
  it('starts in one column, with somebody', () => {
    expect(check('start', 'doing/bob')?.problem).toContain('one column');
    expect(check('start', 'spec/eve')).toBeNull();
    expect(check('start', 'done')?.problem).toContain('Somebody');
  });
  it('draws no wire twice', () => {
    expect(check('doing/bob', 'review/dan')?.problem).toContain('already');
  });
});
