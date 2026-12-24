import { MASCOTS, type MascotName } from '~/constants/mascots';
import type { FlowSchema, KindSchema } from '~shared/board';
import { findKind } from '~shared/routes/findKind';

const FITS: Record<KindSchema, MascotName> = {
  spec: 'translator',
  split: 'manager',
  build: 'builder',
  check: 'reviewer',
  commit: 'guard',
  task: 'claude',
};

const isMascot = (name: string | undefined): name is MascotName =>
  name !== undefined && Object.hasOwn(MASCOTS, name);

export const chooseMascot = (
  agent: string,
  flow: Pick<FlowSchema, 'mascots' | 'routes' | 'steps'> | undefined
): MascotName => {
  const picked = flow?.mascots[agent];
  if (isMascot(picked)) return picked;
  const block = flow?.routes
    .flatMap(({ blocks }) => blocks)
    .find((one) => one.agent === agent);
  const kind = findKind(flow?.steps ?? [], block?.step);
  return kind ? FITS[kind] : 'claude';
};
