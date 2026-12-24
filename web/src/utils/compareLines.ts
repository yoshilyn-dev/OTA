export type ChangedLine = { kind: 'same' | 'gone' | 'new'; text: string };

const AROUND = 3;

const toLines = (text: string) => (text ? text.split(/\r?\n/) : []);

export const compareLines = (before: string, after: string): ChangedLine[] => {
  const old = toLines(before);
  const fresh = toLines(after);
  const shorter = Math.min(old.length, fresh.length);
  let head = 0;
  while (head < shorter && old[head] === fresh[head]) head += 1;
  let tail = 0;
  while (tail < shorter - head && old.at(-1 - tail) === fresh.at(-1 - tail)) {
    tail += 1;
  }
  const end = fresh.length - tail;
  const as = (kind: ChangedLine['kind'], lines: string[]) =>
    lines.map((text) => ({ kind, text }));
  return [
    ...as('same', fresh.slice(Math.max(0, head - AROUND), head)),
    ...as('gone', old.slice(head, old.length - tail)),
    ...as('new', fresh.slice(head, end)),
    ...as('same', fresh.slice(end, end + AROUND)),
  ];
};
