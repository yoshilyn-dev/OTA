import type { BoardSchema } from '~shared/board';

const CLOCK = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
});

export const describeRest = ({
  paused,
  resting,
}: Pick<BoardSchema, 'paused' | 'resting'>): string => {
  if (paused) return 'Paused. Nothing new starts until you resume.';
  if (!resting) return '';
  const used = Math.round(resting.used);
  return `Resting until ${CLOCK.format(resting.until)}. ${used}% of your 5-hour limit is used.`;
};
