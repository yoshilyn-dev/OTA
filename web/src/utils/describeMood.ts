import type { BoardMoodSchema } from '~shared/board';

export const describeMood = (mood: BoardMoodSchema | undefined): string => {
  if (mood?.yours) return 'Needs you';
  return mood?.working ? `${mood.working} working` : 'Nobody is working';
};
