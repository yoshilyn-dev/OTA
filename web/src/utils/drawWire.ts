import type { Point } from './layWires';

const TIP = 9;

/** The line and its arrow tip, as two paths. It ends to the right or upwards. */
export const drawWire = (points: Point[]): { line: string; tip: string } => {
  const end = points.at(-1);
  const before = points.at(-2);
  if (!end || !before) return { line: '', tip: '' };
  const { x, y } = end;
  const isUp = before.y !== y;
  const last = isUp ? { x, y: y + TIP } : { x: x - TIP, y };
  const line = [...points.slice(0, -1), last]
    .map((point, at) => `${at ? 'L' : 'M'}${point.x} ${point.y}`)
    .join('');
  const tip = isUp
    ? `M${x - 8} ${y + TIP}v-3h3v-3h3v-3h4v3h3v3h3v3z`
    : `M${x - TIP} ${y - 8}h3v3h3v3h3v4h-3v3h-3v3h-3z`;
  return { line, tip };
};
