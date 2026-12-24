import type { StepSchema } from '~shared/board';

export const STEP_TEXT: Record<StepSchema, string> = {
  spec: 'Spec',
  todo: 'To do',
  doing: 'In progress',
  review: 'Review',
  done: 'Done',
};
