import { fitEffort } from './fitEffort';

import type { TicketSchema } from '~shared/board';
import type { ModelSchema } from '~shared/contract';

/** What is null stays with each agent's own setting. */
export type TicketHow = Pick<TicketSchema, 'model' | 'effort'>;

export const fitTicketHow = (
  { model, effort }: TicketHow,
  models: ModelSchema[]
): TicketHow => {
  const levels = models.find(({ id }) => id === model)?.efforts;
  if (!levels) return { model: null, effort };
  return {
    model,
    effort: effort && levels.length ? fitEffort(effort, levels) : null,
  };
};
