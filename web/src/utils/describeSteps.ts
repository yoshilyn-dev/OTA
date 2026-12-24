import type { StepItem } from './groupSteps';

export const describeSteps = (steps: StepItem[]): string => {
  const failed = steps.filter(({ state }) => state === 'failed').length;
  const count = `${steps.length} step${steps.length === 1 ? '' : 's'}`;
  return failed ? `${count}, ${failed} failed` : count;
};
