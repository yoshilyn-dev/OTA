import { expect, it } from 'vitest';

import { drawWire } from './drawWire';

it('stops where the arrow tip starts', () => {
  const across = drawWire([
    { x: 0, y: 10 },
    { x: 50, y: 10 },
  ]);
  expect(across.line).toBe('M0 10L41 10');
  expect(across.tip.startsWith('M41 2')).toBe(true);
  const up = drawWire([
    { x: 0, y: 90 },
    { x: 50, y: 90 },
    { x: 50, y: 40 },
  ]);
  expect(up.line).toBe('M0 90L50 90L50 49');
  expect(up.tip.startsWith('M42 49')).toBe(true);
});
it('draws nothing without two points', () => {
  expect(drawWire([])).toEqual({ line: '', tip: '' });
});
