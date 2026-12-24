import type { WireSchema } from '../board';

type Ends = Pick<WireSchema, 'from' | 'to' | 'when'>;

/** The blocks that would pass work around if this wire was added too. */
export const findCircle = (
  wires: Ends[],
  { from, to }: Pick<WireSchema, 'from' | 'to'>
): string[] | null => {
  const tried = new Set<string>();
  const walk = (at: string): string[] | null => {
    if (at === from) return [at];
    if (tried.has(at)) return null;
    tried.add(at);
    for (const wire of wires) {
      if (wire.when !== 'done' || wire.from !== at) continue;
      const rest = walk(wire.to);
      if (rest) return [at, ...rest];
    }
    return null;
  };
  return walk(to);
};
