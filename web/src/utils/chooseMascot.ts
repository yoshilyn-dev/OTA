import { MASCOTS, type MascotName } from '~/constants/mascots';
import type { FlowSchema, WorkStepSchema } from '~shared/board';

const FITS: Record<WorkStepSchema, MascotName> = {
  spec: 'translator',
  todo: 'manager',
  doing: 'builder',
  review: 'reviewer',
};

const isMascot = (name: string | undefined): name is MascotName =>
  name !== undefined && Object.hasOwn(MASCOTS, name);

export const chooseMascot = (
  agent: string,
  flow: Pick<FlowSchema, 'mascots' | 'places'> | undefined
): MascotName => {
  const picked = flow?.mascots[agent];
  if (isMascot(picked)) return picked;
  const place = flow?.places.find((one) => one.agent === agent);
  return place ? FITS[place.step] : 'claude';
};
