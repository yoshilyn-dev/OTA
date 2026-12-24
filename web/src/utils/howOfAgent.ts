import { fitEffort } from './fitEffort';

import type { AgentFormSchema } from '~shared/board';
import type { HowSchema, ModelSchema } from '~shared/contract';

export const howOfAgent = (
  agent: Pick<AgentFormSchema, 'model' | 'effort'> | undefined,
  usual: HowSchema,
  models: ModelSchema[]
): HowSchema => {
  const inherits = !agent || agent.model === 'inherit';
  const model = inherits ? usual.model : agent.model;
  const effort = agent?.effort ?? usual.effort;
  const levels = models.find(({ id }) => id === model)?.efforts;
  return { model, effort: levels?.length ? fitEffort(effort, levels) : effort };
};
