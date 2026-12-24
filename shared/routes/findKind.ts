import type { KindSchema, StepSchema } from '../board';

export const findKind = (
  steps: StepSchema[],
  id: string | undefined
): KindSchema | undefined => steps.find((step) => step.id === id)?.kind;
