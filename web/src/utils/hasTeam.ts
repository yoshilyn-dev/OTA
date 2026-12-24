import type { FlowSchema } from '~shared/board';

export const hasTeam = ({ routes }: Pick<FlowSchema, 'routes'>): boolean =>
  routes.some(({ blocks }) => blocks.length > 0);
