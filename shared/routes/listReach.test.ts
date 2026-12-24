import { expect, it } from 'vitest';

import { listReach } from './listReach';

it('walks along the wires, and back', () => {
  const wires = [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' },
    { from: 'x', to: 'c' },
  ];
  expect([...listReach(wires, 'a')]).toEqual(['a', 'b', 'c']);
  expect([...listReach(wires, 'c', true)]).toEqual(['c', 'b', 'x', 'a']);
});
