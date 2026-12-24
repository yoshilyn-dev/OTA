import { expect, it } from 'vitest';

import type { WireSchema } from '../board';

import { cutCircles } from './cutCircles';

const wire = (from: string, to: string, when: WireSchema['when'] = 'done') => ({
  ...{ from, to, when, ask: false, most: 3, hint: '' },
});

it('leaves out only what closes a circle', () => {
  const fine = [wire('a/a', 'b/b'), wire('b/b', 'c/c')];
  const back = wire('c/c', 'a/a', 'failed');
  expect(cutCircles([...fine, back])).toEqual([...fine, back]);
  expect(cutCircles([...fine, wire('c/c', 'a/a'), back])).toEqual([
    ...fine,
    back,
  ]);
  expect(cutCircles([wire('a/a', 'a/a')])).toEqual([]);
});
