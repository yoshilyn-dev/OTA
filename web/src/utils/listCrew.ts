import { listStarts } from './listStarts';

import type { FlowSchema } from '~shared/board';
import { listUsable } from '~shared/routes/listUsable';

/** Whoever starts comes first, the others follow the columns. */
export const listCrew = (
  flow: Pick<FlowSchema, 'routes' | 'steps'>
): string[] => {
  const usable = listUsable(flow);
  const [first] = usable;
  const blocks = usable.flatMap((route) => route.blocks);
  const inOrder = flow.steps.flatMap(({ id }) =>
    blocks.filter(({ step }) => step === id).map(({ agent }) => agent)
  );
  return [...new Set([...(first ? listStarts(first) : []), ...inOrder])];
};
