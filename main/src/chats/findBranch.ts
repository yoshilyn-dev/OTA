import { findParents } from './findParents';
import type { SavedLine } from './readLines';

/** Not documented, but tested: Claude only knows the branch marked last. */
export const findBranch = (lines: SavedLine[]) => {
  const last = lines.findLast(({ uuid, isSidechain }) => uuid && !isSidechain);
  const branch = findParents(lines, [last?.uuid ?? '']);
  const mark = lines.findLast(({ type }) => type === 'last-prompt')?.leafUuid;
  const isKnown = lines.some(({ uuid }) => uuid === mark);
  if (!mark || !isKnown || branch.has(mark)) return branch;
  return findParents(lines, [mark]);
};
