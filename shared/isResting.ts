import type { LimitSchema } from './board';

export const isResting = (limit: LimitSchema | null): boolean =>
  limit?.state === 'resting' || limit?.state === 'full';
