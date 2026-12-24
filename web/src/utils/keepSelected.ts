import type { FlowSchema, RouteSchema } from '~shared/board';

export type SetupSelected =
  | { kind: 'agent'; name: string }
  | { kind: 'step'; id: string }
  | { kind: 'wire'; from: string; to: string }
  | null;

/** Null when the step or the wire is gone. */
export const keepSelected = (
  selected: SetupSelected,
  { steps }: Pick<FlowSchema, 'steps'>,
  { wires }: Pick<RouteSchema, 'wires'>
): SetupSelected => {
  if (selected?.kind === 'step') {
    return steps.some(({ id }) => id === selected.id) ? selected : null;
  }
  if (selected?.kind === 'wire') {
    const { from, to } = selected;
    const isThere = wires.some((one) => one.from === from && one.to === to);
    return isThere ? selected : null;
  }
  return selected;
};
