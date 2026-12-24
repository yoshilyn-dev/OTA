import type { FlowSchema } from '~shared/board';
import { WORK_STEPS } from '~shared/steps';

export const listCrew = ({ places }: Pick<FlowSchema, 'places'>): string[] => {
  const inOrder = WORK_STEPS.flatMap((step) =>
    places.filter((place) => place.step === step)
  );
  return [...new Set(inOrder.map(({ agent }) => agent))];
};
