import type { FlowSchema, WorkStepSchema } from '~shared/board';

export const placeAgent = (
  flow: FlowSchema,
  agent: string,
  step: WorkStepSchema | null
): FlowSchema => {
  const others = flow.places.filter((place) => place.agent !== agent);
  return { ...flow, places: step ? [...others, { agent, step }] : others };
};
