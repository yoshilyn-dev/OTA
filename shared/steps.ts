import type { StepSchema } from './board';

export const KINDS = [
  'spec',
  'split',
  'build',
  'check',
  'commit',
  'task',
] as const;
/** Every route runs from you to done. No step can be called one of these. */
export const START = 'start';
export const DONE = 'done';

export const USUAL_STEPS: StepSchema[] = [
  { id: 'spec', name: 'Spec', kind: 'spec', share: 'split' },
  { id: 'todo', name: 'To do', kind: 'split', share: 'split' },
  { id: 'doing', name: 'In progress', kind: 'build', share: 'split' },
  { id: 'review', name: 'Review', kind: 'check', share: 'split' },
];
