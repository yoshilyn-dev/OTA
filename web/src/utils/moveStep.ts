import type { StepSchema } from '~shared/board';

export const moveStep = (
  steps: StepSchema[],
  id: string,
  by: -1 | 1
): StepSchema[] => {
  const at = steps.findIndex((step) => step.id === id);
  const step = steps[at];
  if (!step || !steps[at + by]) return steps;
  return steps.toSpliced(at, 1).toSpliced(at + by, 0, step);
};
