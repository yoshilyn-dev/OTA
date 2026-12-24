import { describe, expect, it } from 'vitest';

import { moveBlock } from './moveBlock';

import type { StepSchema } from '~shared/board';
import { draftRoute } from '~shared/routes/draftRoute';
import { listProblems } from '~shared/routes/listProblems';
import { USUAL_STEPS } from '~shared/steps';

const steps: StepSchema[] = [
  ...USUAL_STEPS,
  { id: 'commit', name: 'Commit', kind: 'commit', share: 'split' },
];
const empty = draftRoute('empty', { steps, routes: [] });
const place = (route: typeof empty, agent: string, to: string) =>
  moveBlock(route, { agent, from: null, to }, steps);
const route = place(place(empty, 'bob', 'doing'), 'dan', 'review');

describe('moveBlock', () => {
  it('wires in somebody from the bench', () => {
    const next = place(route, 'kim', 'commit');
    const wires = next.wires.map(({ from, to, ask }) => [from, to, ask]);
    expect(wires).toContainEqual(['review/dan', 'commit/kim', true]);
    expect(wires).toContainEqual(['commit/kim', 'done', false]);
    expect(wires).not.toContainEqual(['review/dan', 'done', false]);
    expect(listProblems(next, steps)).toEqual([]);
  });
  it('takes somebody to another column', () => {
    const move = { agent: 'bob', from: 'doing', to: 'spec' };
    expect(moveBlock(route, move, steps).blocks).toEqual([
      { step: 'review', agent: 'dan' },
      { step: 'spec', agent: 'bob' },
    ]);
  });
  it('puts somebody on the bench, and leaves the rest wired', () => {
    const next = moveBlock(
      route,
      { agent: 'dan', from: 'review', to: null },
      steps
    );
    expect(next.blocks).toHaveLength(1);
    expect(listProblems(next, steps)).toEqual([]);
  });
  it('changes nothing in the same column', () => {
    const move = { agent: 'bob', from: 'doing', to: 'doing' };
    expect(moveBlock(route, move, steps)).toBe(route);
  });
});
