import { describe, expect, it } from 'vitest';

import { listChoices } from './listChoices';

import type { RouteSchema } from '~shared/board';
import { addBlock } from '~shared/routes/addBlock';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

const route = (id: string, ...blocks: [string, string][]): RouteSchema => ({
  ...blocks.reduce(
    (now, [step, agent]) => addBlock(now, { step, agent }, steps),
    draftRoute('empty', { steps, routes: [] })
  ),
  id,
  name: id.toUpperCase(),
  about: `About ${id}`,
});
const feature = route('feature', ['spec', 'ann'], ['doing', 'bob']);
const quick = route('quick', ['doing', 'bob'], ['doing', 'eve']);
const list = (...routes: RouteSchema[]) => listChoices({ steps, routes });

describe('listChoices', () => {
  it('has nothing to choose with one usable route', () => {
    expect(list(feature)).toEqual([]);
    expect(list(feature, route('empty'))).toEqual([]);
  });
  it('lets the first agent pick, or you', () => {
    expect(list(feature, quick).map(({ name }) => name)).toEqual([
      ...['Automatic', 'FEATURE', 'QUICK', 'QUICK, Bob', 'QUICK, Eve'],
    ]);
    expect(list(feature, quick).at(-1)).toEqual({
      value: 'quick/eve',
      name: 'QUICK, Eve',
      about: 'About quick',
      starts: ['eve'],
      route: 'quick',
      agent: 'eve',
    });
  });
  it('is not automatic when nobody writes a spec first', () => {
    expect(list(quick, feature)[0]?.value).toBe('quick');
    const pair = route('pair', ['spec', 'ann'], ['spec', 'eve']);
    expect(list(pair, feature)[0]?.value).toBe('pair');
  });
});
