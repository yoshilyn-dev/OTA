import type { StepSchema, WireSchema } from '../board';
import { START } from '../steps';

import { findKind } from './findKind';
import { readBlockId } from './readBlockId';

const USUAL_ROUNDS = 3;

/** Nothing is committed without your yes, unless you turn that off. */
export const createWire = (
  {
    from,
    to,
    when = 'done',
  }: Pick<WireSchema, 'from' | 'to'> & {
    when?: WireSchema['when'];
  },
  steps: StepSchema[]
): WireSchema => {
  const { step } = readBlockId(to);
  const isCommit = findKind(steps, step) === 'commit';
  const ask = isCommit && when === 'done' && from !== START;
  return { from, to, when, ask, most: USUAL_ROUNDS, hint: '' };
};
