import type { SavedLine } from './readLines';

export const findParents = (lines: SavedLine[], ids: string[]) => {
  const byId = new Map(lines.map((line) => [line.uuid, line]));
  const found = new Set<string>();
  for (const start of ids) {
    let id: string | null | undefined = start;
    while (id && !found.has(id)) {
      found.add(id);
      const line = byId.get(id);
      id = line?.parentUuid ?? line?.logicalParentUuid;
    }
  }
  return found;
};
