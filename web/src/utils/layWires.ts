import type { WireSchema } from '~shared/board';

export type Spot = {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** The height at which wires come in and go out. */
  port: number;
};
export type Point = { x: number; y: number };
type Ends = Pick<WireSchema, 'from' | 'to' | 'when'>;
type Laid = { points: Point[]; mark: Point };

/** From the right side of a card to its port for “sent back”, as in setup.css. */
export const BACK_PORT = 28;
const ENTRY = 24;
const NEXT_ENTRY = 12;
const BESIDE = 20;
const UNDER = 16;
const APART = 8;
const AIR = 4;
/** From the arrow tip of a wire that goes back to its number. */
const MARK = 36;

const half = (a: number, b: number) => Math.round((a + b) / 2);
const middle = (a: Point, b: Point): Point => ({
  x: half(a.x, b.x),
  y: half(a.y, b.y),
});

/** Wires that share a gutter or a lane each get their own track in it. */
const createTracks = (place: (index: number, count: number) => number) => {
  const tracks = new Map<number, Map<string, number>>();
  return {
    take: (at: number, key: string, order: number) => {
      const track = tracks.get(at) ?? new Map<string, number>();
      tracks.set(at, track.set(key, order));
      return () => {
        const keys = [...track.entries()]
          .toSorted((a, b) => a[1] - b[1])
          .map(([one]) => one);
        return at + place(keys.indexOf(key), keys.length) * APART;
      };
    },
  };
};

/**
 * Only straight lines, that go around the blocks: between two columns, or in
 * the lane under a row. A wire that leads to nobody is left out as null.
 */
export const layWires = (wires: Ends[], spots: Spot[]): (Laid | null)[] => {
  const gutters = createTracks((index, count) => index - (count - 1) / 2);
  const lanes = createTracks((index) => index);
  const find = (id: string) => spots.find((spot) => spot.id === id);
  const lefts = [...new Set(spots.map(({ left }) => left))];

  const besideLeft = ({ left }: Spot) => left - BESIDE;
  const besideRight = ({ right }: Spot) => {
    const next = Math.min(...lefts.filter((left) => left > right));
    return next - right < 3 * BESIDE ? next - BESIDE : right + BESIDE;
  };
  const listBetween = (a: Spot, b: Spot, isWithEnds: boolean) => {
    const from = Math.min(a.left, b.left);
    const to = Math.max(a.left, b.left);
    return spots.filter(({ left }) =>
      isWithEnds ? left >= from && left <= to : left > from && left < to
    );
  };
  const isFree = (y: number, among: Spot[]) =>
    among.every(({ top, bottom }) => y < top - AIR || y > bottom + AIR);
  const findLane = (among: Spot[], a: number, b: number) =>
    among
      .map(({ bottom }) => bottom + UNDER)
      .filter((y) => isFree(y, among))
      .toSorted(
        (y, z) =>
          Math.abs(y - a) + Math.abs(y - b) - Math.abs(z - a) - Math.abs(z - b)
      )[0] ?? Math.max(a, b);
  const isOver = (spot: Spot, lane: number) =>
    spots.every(
      ({ left, top }) =>
        left !== spot.left || top <= spot.top || top > lane || lane < spot.top
    ) && lane > spot.bottom;

  const layForward = ({ from: key }: Ends, from: Spot, to: Spot) => {
    const start = { x: from.right, y: from.port };
    const end = { x: to.left, y: to.port };
    const isOnward = to.left > from.right;
    const among = listBetween(from, to, !isOnward);
    const isDirect = isOnward && isFree(start.y, among);
    if (isDirect && start.y === end.y) return () => [start, end];
    if (isOnward && (isDirect || isFree(end.y, among))) {
      const at = isDirect ? besideLeft(to) : besideRight(from);
      const turn = gutters.take(at, key, start.y);
      return () => {
        const x = turn();
        return [start, { x, y: start.y }, { x, y: end.y }, end];
      };
    }
    const lane = findLane(among, start.y, end.y);
    const down = gutters.take(besideRight(from), key, start.y);
    const up = gutters.take(besideLeft(to), key, start.y);
    const across = lanes.take(
      lane,
      `${from.id} ${to.id}`,
      Math.abs(to.left - from.left)
    );
    return () => {
      const [x, y, last] = [down(), across(), up()];
      return [
        ...[start, { x, y: start.y }, { x, y }],
        ...[{ x: last, y }, { x: last, y: end.y }, end],
      ];
    };
  };

  const layBack = (from: Spot, to: Spot, index: number) => {
    const key = `${from.id} back ${to.id}`;
    const start = { x: from.right - BACK_PORT, y: from.bottom };
    const end = {
      x: to.left + ENTRY + index * NEXT_ENTRY,
      y: to.bottom,
    };
    const lane = findLane(listBetween(from, to, true), start.y, end.y);
    const length = Math.abs(start.x - end.x);
    const across = lanes.take(lane, key, length);
    const goAround = (spot: Spot, x: number, beside: number) => {
      if (isOver(spot, lane)) return () => [{ x, y: across() }];
      const under = lanes.take(spot.bottom + UNDER, key, length);
      const turn = gutters.take(beside, key, spot.port);
      return () => {
        const [y, aside] = [under(), turn()];
        return [{ x, y }, ...[y, across()].map((at) => ({ x: aside, y: at }))];
      };
    };
    const isLeft = to.left < from.left;
    const leave = goAround(
      from,
      start.x,
      isLeft ? besideLeft(from) : besideRight(from)
    );
    const arrive = goAround(
      to,
      end.x,
      isLeft ? besideRight(to) : besideLeft(to)
    );
    return () => [start, ...leave(), ...arrive().reverse(), end];
  };

  const plans = wires.map((wire, at) => {
    const from = find(wire.from);
    const to = find(wire.to);
    if (!from || !to) return null;
    if (wire.when === 'done') return layForward(wire, from, to);
    const earlier = wires.slice(0, at);
    const index = earlier.filter(
      (one) => one.when === 'failed' && one.to === wire.to
    ).length;
    return layBack(from, to, index);
  });

  return plans.map((plan, at) => {
    const wire = wires[at];
    if (!plan || !wire) return null;
    const points = plan();
    const legs = points.slice(1).map((point, i) => {
      const before = points[i] ?? point;
      const length = Math.abs(before.x - point.x + before.y - point.y);
      return { length, mark: middle(before, point) };
    });
    if (wire.when === 'failed') {
      const [x, y] = [points.at(-1)?.x ?? 0, points.at(-2)?.y ?? 0];
      const away = (points.at(-3)?.x ?? x) - x;
      const aside = Math.sign(away) * Math.min(MARK, Math.abs(away) / 2);
      return { points, mark: { x: Math.round(x + aside), y } };
    }
    const [longest] = legs.toSorted((a, b) => b.length - a.length);
    const isShared =
      wires.filter(({ from, when }) => from === wire.from && when === 'done')
        .length > 1;
    const corner = isShared && legs.length > 1 && points.at(-2);
    const mark = corner || longest?.mark;
    return mark ? { points, mark } : null;
  });
};
