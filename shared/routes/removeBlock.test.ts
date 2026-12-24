import { describe, expect, it } from 'vitest';

import { USUAL_STEPS } from '../steps';

import { addBlock } from './addBlock';
import { draftRoute } from './draftRoute';
import { listProblems } from './listProblems';
import { removeBlock } from './removeBlock';

const TEAM = [
  { step: 'spec', agent: 'ann' },
  { step: 'todo', agent: 'max' },
  { step: 'doing', agent: 'bob' },
  { step: 'doing', agent: 'eve' },
  { step: 'review', agent: 'dan' },
];
const steps = USUAL_STEPS;
const route = TEAM.reduce(
  (before, block) => addBlock(before, block, steps),
  draftRoute('empty', { steps, routes: [] })
);
const isOn = (left: typeof route, from: string, to: string) =>
  left.wires.some((wire) => wire.from === from && wire.to === to);

describe('removeBlock', () => {
  it('joins whoever was before and after', () => {
    const left = removeBlock(route, 'todo/max');
    expect(isOn(left, 'spec/ann', 'doing/bob')).toBe(true);
    expect(isOn(left, 'spec/ann', 'doing/eve')).toBe(true);
    expect(listProblems(left, steps)).toEqual([]);
  });
  it('adds no shortcut past somebody who stands beside them', () => {
    const left = removeBlock(route, 'doing/bob');
    expect(isOn(left, 'todo/max', 'review/dan')).toBe(false);
    expect(listProblems(left, steps)).toEqual([]);
  });
  it('works for everybody, one after the other', () => {
    let left = route;
    for (const { step, agent } of TEAM.slice(0, -1)) {
      left = removeBlock(left, `${step}/${agent}`);
      expect(listProblems(left, steps)).toEqual([]);
    }
    const none = removeBlock(left, 'review/dan');
    expect(none).toMatchObject({ blocks: [], wires: [] });
    expect(removeBlock(none, 'review/dan')).toBe(none);
  });
});
