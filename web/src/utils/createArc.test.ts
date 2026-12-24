import { describe, expect, it } from 'vitest';

import { createArc } from './createArc';

describe('createArc', () => {
  const arc = createArc(200, 50);

  it('starts where it was and ends at home', () => {
    expect(arc[0]).toBe('translate(200.0px, 50.0px)');
    expect(arc.at(-1)).toMatch(/^translate\(0\.0px, -?0\.0px\)$/);
  });
  it('goes up on the way', () => {
    const heights = createArc(200, 0).map((point) =>
      Number(point.match(/, (-?[\d.]+)px/)?.[1])
    );
    expect(Math.min(...heights)).toBe(-46);
  });
});
