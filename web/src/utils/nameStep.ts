import type { StepSchema } from '~shared/board';
import { DONE } from '~shared/steps';

/** A ticket whose step is gone stands in the first column. */
export const nameStep = (id: string, steps: StepSchema[]): string =>
  id === DONE
    ? 'Done'
    : ((steps.find((step) => step.id === id) ?? steps[0])?.name ?? '');
