import { fitEffort } from './fitEffort';

import type { HowSchema, RequestResult } from '~shared/contract';

export const fitHow = (
  wanted: HowSchema | null,
  { models, start }: RequestResult['models']
): HowSchema => {
  const model = models.find(({ id }) => id === wanted?.model);
  if (!wanted || !model) return start;
  return {
    model: wanted.model,
    effort: fitEffort(wanted.effort, model.efforts),
  };
};
