export type PatchLine = {
  kind: 'same' | 'gone' | 'new' | 'place';
  text: string;
};

const PLACE = /^@@ -(\d+)(?:,\d+)? \+(\d+)/;
const KINDS: Record<string, PatchLine['kind']> = { '+': 'new', '-': 'gone' };

export const readPatch = (patch: string): PatchLine[] => {
  if (!patch) return [];
  const lines = patch.replace(/\r?\n$/, '').split(/\r?\n/);
  const start = Math.max(
    0,
    lines.findIndex((line) => PLACE.test(line))
  );
  return lines.slice(start).flatMap((line): PatchLine[] => {
    const place = line.match(PLACE);
    // A file that is gone has no new lines, so they start at 0.
    if (place) {
      const start = Number(place[2]) || Number(place[1]);
      return [{ kind: 'place', text: `Line ${start}` }];
    }
    if (line.startsWith('\\')) return [];
    return [{ kind: KINDS[line.charAt(0)] ?? 'same', text: line.slice(1) }];
  });
};
