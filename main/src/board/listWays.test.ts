import { describe, expect, it } from 'vitest';

import { listWays } from './listWays';

import type { RouteSchema, StepSchema, WireSchema } from '~shared/board';

const steps: StepSchema[] = [
  { id: 'plan', name: 'Plan', kind: 'spec', share: 'split' },
  { id: 'fix', name: 'Fix', kind: 'build', share: 'turns' },
  { id: 'ship', name: 'Ship', kind: 'commit', share: 'turns' },
];
const wire = (from: string, to: string, ask = false): WireSchema => ({
  ...{ from, to, ask, when: 'done', most: 3, hint: '' },
});
const route = (id: string, ...wires: WireSchema[]): RouteSchema => ({
  ...{ id, name: id, about: '', wires },
  blocks: [...new Set(wires.flatMap(({ from, to }) => [from, to]))].flatMap(
    (end) => {
      const [step = '', agent] = end.split('/');
      return agent ? [{ step, agent }] : [];
    }
  ),
});
const flow = (...routes: RouteSchema[]) => ({
  ...{ steps, routes, mostRuns: 10, mostTokens: 1_000_000 },
});
const at = { route: '', step: 'plan', agent: 'ann' };

describe('listWays', () => {
  it('is one way to a step where they take turns, and any question counts', () => {
    const one = route(
      'one',
      ...[wire('start', 'plan/ann'), wire('plan/ann', 'ship/bob')],
      ...[wire('plan/ann', 'ship/dan', true), wire('ship/bob', 'done')],
      wire('ship/dan', 'done')
    );
    expect(listWays(flow(one), { ...at, route: 'one' })).toMatchObject([
      { to: 'ship/', ask: true },
    ]);
  });
  it('asks before an agent can pick a route that starts with a commit', () => {
    const one = route(
      'one',
      ...[wire('start', 'plan/ann'), wire('plan/ann', 'fix/bob')],
      wire('fix/bob', 'done')
    );
    const two = route(
      'two',
      ...[wire('start', 'ship/dan'), wire('ship/dan', 'done')]
    );
    expect(listWays(flow(one, two), at)).toMatchObject([
      { key: 'one: fix/bob', ask: false },
      { key: 'two: ship/dan', ask: true },
    ]);
  });
});
