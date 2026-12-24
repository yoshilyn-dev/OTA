import type { BlockSchema } from '../board';

export const toBlockId = ({ step, agent }: BlockSchema): string =>
  `${step}/${agent}`;
