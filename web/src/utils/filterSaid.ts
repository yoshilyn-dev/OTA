import type { SaidSchema } from '~shared/board';

export type Selected =
  { kind: 'ticket'; id: number } | { kind: 'agent'; name: string } | null;

export const filterSaid = (
  said: SaidSchema[],
  selected: Selected
): SaidSchema[] => {
  if (!selected) return said;
  return said.filter(({ from, to, ticket }) =>
    selected.kind === 'ticket'
      ? ticket === selected.id
      : from === selected.name || to === selected.name
  );
};
