import { describe, expect, it } from 'vitest';

import { listTargets } from './listTargets';
import { moveBlock } from './moveBlock';

import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

const route = [
  ['dan', 'review'],
  ['ann', 'spec'],
  ['bob', 'doing'],
].reduce(
  (now, [agent = '', to = '']) =>
    moveBlock(now, { agent, from: null, to }, steps),
  draftRoute('empty', { steps, routes: [] })
);

describe('listTargets', () => {
  it('offers who can still be wired, in the order of the columns', () => {
    const from = 'spec/ann';
    expect(listTargets(route, { from, when: 'done' }, steps)).toEqual({
      open: ['review/dan', 'done'],
      shut: [],
    });
  });
  it('says who would close a circle', () => {
    const from = 'doing/bob';
    const { open, shut } = listTargets(route, { from, when: 'done' }, steps);
    expect(open).toEqual(['done']);
    expect(shut.map(({ to }) => to)).toEqual(['spec/ann']);
    expect(shut[0]?.problem).toContain('Bob → Ann → Bob');
  });
  it('never sends work back to Done', () => {
    const from = 'review/dan';
    const { open } = listTargets(route, { from, when: 'failed' }, steps);
    expect(open).toEqual(['spec/ann']);
  });
});
