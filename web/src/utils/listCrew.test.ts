import { describe, expect, it } from 'vitest';

import { listCrew } from './listCrew';

import { addBlock } from '~shared/routes/addBlock';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

const route = (...blocks: [string, string][]) =>
  blocks.reduce(
    (now, [step, agent]) => addBlock(now, { step, agent }, steps),
    draftRoute('empty', { steps, routes: [] })
  );

describe('listCrew', () => {
  it('follows the columns of all routes, and names everybody once', () => {
    const feature = route(
      ['review', 'reviewer'],
      ['doing', 'backend'],
      ['spec', 'translator']
    );
    const quick = route(['doing', 'frontend'], ['doing', 'backend']);
    expect(listCrew({ steps, routes: [feature, quick] })).toEqual([
      ...['translator', 'backend', 'frontend', 'reviewer'],
    ]);
  });
  it('starts with whoever starts on the first route', () => {
    const quick = route(['doing', 'backend']);
    const feature = route(['spec', 'translator'], ['doing', 'backend']);
    expect(listCrew({ steps, routes: [quick, feature] })).toEqual([
      ...['backend', 'translator'],
    ]);
  });
  it('leaves out a route that is not finished', () => {
    const { wires: _, ...draft } = route(['spec', 'translator']);
    const routes = [{ ...draft, wires: [] }, route(['doing', 'backend'])];
    expect(listCrew({ steps, routes })).toEqual(['backend']);
  });
});
