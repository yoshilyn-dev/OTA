import type { EffortSchema } from '~shared/contract';
import { EFFORTS } from '~shared/efforts';

export const fitEffort = (
  wanted: EffortSchema,
  supported: EffortSchema[]
): EffortSchema => {
  const upTo = EFFORTS.slice(0, EFFORTS.indexOf(wanted) + 1);
  return upTo.findLast((level) => supported.includes(level)) ?? wanted;
};
