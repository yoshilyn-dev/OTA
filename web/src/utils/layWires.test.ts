import { describe, expect, it } from 'vitest';

import { layWires, type Point, type Spot } from './layWires';

const WIDE = 100;
const GUTTER = 40;
const ROW = 148;
const spot = (id: string, column: number, row = 0): Spot => {
  const left = column * (WIDE + GUTTER);
  const top = row * ROW;
  const right = left + WIDE;
  return { id, left, right, top, bottom: top + 108, port: top + 80 };
};
const wire = (from: string, to: string, when: 'done' | 'failed' = 'done') => ({
  from,
  to,
  when,
});
const lay = (spots: Spot[], ...wires: ReturnType<typeof wire>[]) =>
  layWires(wires, spots).map((laid) => laid?.points ?? []);

/** Whether any part of the wire runs through a block. */
const isCovering = (points: Point[], spots: Spot[]) =>
  points.slice(1).some((b, i) => {
    const a = points[i] ?? b;
    return spots.some(
      ({ left, right, top, bottom }) =>
        Math.max(a.x, b.x) > left &&
        Math.min(a.x, b.x) < right &&
        Math.max(a.y, b.y) > top &&
        Math.min(a.y, b.y) < bottom
    );
  });
const isStraight = (points: Point[]) =>
  points.slice(1).every((b, i) => points[i]?.x === b.x || points[i]?.y === b.y);

describe('layWires', () => {
  const [a, b, c, low] = [
    spot('a', 0),
    spot('b', 1),
    spot('c', 2),
    spot('low', 1, 1),
  ];
  const all = [a, b, c, low];

  it('goes straight on to the next column', () => {
    expect(lay(all, wire('a', 'b'))).toEqual([
      [
        { x: 100, y: 80 },
        { x: 140, y: 80 },
      ],
    ]);
  });
  it('turns between two columns', () => {
    const [points] = lay(all, wire('a', 'low'));
    expect(points?.map(({ y }) => y)).toEqual([80, 80, 228, 228]);
    expect(points?.[1]?.x).toBe(120);
  });
  it('gives each agent its own track there', () => {
    const [first, second] = lay(all, wire('b', 'c'), wire('low', 'c'));
    expect(first).toHaveLength(2);
    expect(second?.[1]?.x).toBe(260);
    const under = spot('under', 2, 1);
    const crossed = lay(
      [...all, under],
      wire('b', 'under'),
      wire('low', 'c')
    ).map((points) => points[1]?.x);
    expect(crossed).toEqual([256, 264]);
  });
  it('never runs through a block', () => {
    const spots = [...all, spot('d', 3), spot('deep', 0, 1), spot('e', 2, 1)];
    const wires = spots.flatMap((from) =>
      spots
        .filter((to) => to !== from)
        .flatMap((to) => [wire(from.id, to.id), wire(from.id, to.id, 'failed')])
    );
    for (const one of wires) {
      const [points = []] = lay(spots, one);
      expect(points.length).toBeGreaterThan(1);
      expect(isStraight(points)).toBe(true);
      expect([one, isCovering(points, spots)]).toEqual([one, false]);
    }
  });
  it('sends work back under the blocks, and up into the other one', () => {
    const [points = []] = lay(all, wire('c', 'b', 'failed'));
    expect(points[0]).toEqual({ x: 352, y: 108 });
    expect(points[1]).toEqual({ x: 352, y: 124 });
    expect(points.at(-1)).toEqual({ x: 164, y: 108 });
  });
  it('keeps two wires apart in one lane', () => {
    const spots = [a, b, c];
    const [far, near] = lay(
      spots,
      wire('c', 'a', 'failed'),
      wire('c', 'b', 'failed')
    );
    expect(near?.[1]?.y).toBe(124);
    expect(far?.[1]?.y).toBe(132);
  });
  it('puts the mark where no other wire runs', () => {
    const [one, two] = layWires([wire('a', 'b'), wire('a', 'low')], all);
    expect(one?.mark).toEqual({ x: 120, y: 80 });
    expect(two?.mark).toEqual({ x: 120, y: 228 });
    const [back] = layWires([wire('c', 'b', 'failed')], all);
    expect(back?.mark).toEqual({ x: 200, y: 124 });
  });
  it('leaves out a wire that leads to nobody', () => {
    expect(layWires([wire('a', 'gone')], all)).toEqual([null]);
  });
});
