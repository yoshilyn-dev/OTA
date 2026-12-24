import type { SavedLine } from './readLines';

export const findApart = (lines: SavedLine[], known: Set<string>) => {
  const before = ({ parentUuid, logicalParentUuid }: SavedLine) =>
    parentUuid ?? logicalParentUuid ?? '';
  const isKnown = ({ uuid = '' }: SavedLine) => known.has(uuid);
  const wentOn = new Map(
    lines.filter(isKnown).map((line) => [before(line), line.entrypoint])
  );
  const apart = new Map<string, boolean>();
  return lines.filter((line) => {
    if (!line.uuid || isKnown(line)) return false;
    const isApart =
      apart.get(before(line)) ?? wentOn.get(before(line)) !== line.entrypoint;
    apart.set(line.uuid, isApart);
    return isApart;
  });
};
