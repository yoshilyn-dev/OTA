import { MISSED } from './describeMissed';
import { findApart } from './findApart';
import { findBranch } from './findBranch';
import type { SavedLine } from './readLines';
import { toMessages } from './toMessages';

const readUntil = (line: SavedLine) => {
  const [said] = toMessages(line);
  const { content } = (said?.message ?? {}) as { content?: unknown };
  if (said?.type !== 'user' || !Array.isArray(content)) return undefined;
  return String(content[0]?.text).match(MISSED)?.[1];
};

export const findUntold = (lines: SavedLine[]) => {
  const branch = findBranch(lines);
  const told = lines.findLast(
    (line) => branch.has(line.uuid ?? '') && readUntil(line) !== undefined
  );
  const until = told && readUntil(told);
  const after = lines.findIndex(({ uuid }) => uuid && uuid === until) + 1;
  const isNew = new Set(lines.slice(after));
  return findApart(lines, branch).filter((line) => isNew.has(line));
};
