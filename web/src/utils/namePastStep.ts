import { nameStep } from './nameStep';

import type { StepSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { DONE } from '~shared/steps';

/** Of a step that was removed since then, only the id is left. */
export const namePastStep = (id: string, steps: StepSchema[]): string =>
  id === DONE || steps.some((step) => step.id === id)
    ? nameStep(id, steps)
    : nameAgent(id);
