import type { JobSchema } from '~shared/contract';

const CLOCK = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
});

const formatTime = (time: number) => {
  const seconds = Math.max(1, Math.round(time / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

const ENDED = { done: 'Done', failed: 'Failed', stopped: 'Stopped' };

export const describeJob = ({
  state,
  code,
  startedAt,
  endedAt,
}: Pick<JobSchema, 'state' | 'code' | 'startedAt' | 'endedAt'>): string => {
  if (state === 'running' || endedAt === null) {
    return `Running since ${CLOCK.format(startedAt)}`;
  }
  const why = state === 'failed' && code !== null ? ` with code ${code}` : '';
  return `${ENDED[state]}${why} after ${formatTime(endedAt - startedAt)}`;
};
