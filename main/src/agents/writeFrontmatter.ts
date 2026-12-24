import { splitComment } from './splitComment';

const HEAD = /^(\uFEFF?---\r?\n)([\s\S]*?)(\r?\n---[^\n]*)/;
const SPECIAL = /^[\s'"[\]{}>|*&!%#`@-]|: |:$| #/;

const toLine = (key: string, value: string) =>
  `${key}: ${SPECIAL.test(value) ? JSON.stringify(value) : value}`;

const keepComment = (old: string) => {
  const [, comment] = splitComment(old);
  return /^#/.test(comment) ? ` ${comment}` : comment;
};

export const writeFrontmatter = (
  file: string,
  changes: Record<string, string | null>
): string => {
  const [whole, open, head, end] = file.match(HEAD) ?? [];
  if (!whole || !open || head === undefined || !end) {
    return writeFrontmatter(`---\n\n---\n\n${file}`, changes);
  }
  const eol = open.endsWith('\r\n') ? '\r\n' : '\n';
  const left = new Map(Object.entries(changes));
  const lines: string[] = [];
  let isReplaced = false;
  let gap: string[] = [];
  for (const line of head ? head.split(/\r?\n/) : []) {
    if (!line.trim() || line.startsWith('#')) {
      gap.push(line);
      continue;
    }
    const [, key, old = ''] = line.match(/^([\w-]+):\s*(.*)$/) ?? [];
    const goesOn = !key && /^(\s|-(\s|$))/.test(line);
    if (!goesOn) isReplaced = !!key && left.has(key);
    const isGone = goesOn && isReplaced;
    lines.push(...(isGone ? gap.filter((each) => each.trim()) : gap));
    gap = [];
    const value = key && left.get(key);
    if (!isReplaced) lines.push(line);
    else if (key && value) lines.push(toLine(key, value) + keepComment(old));
    if (key) left.delete(key);
  }
  lines.push(...gap);
  for (const [key, value] of left) if (value) lines.push(toLine(key, value));
  return open + lines.join(eol) + end + file.slice(whole.length);
};
