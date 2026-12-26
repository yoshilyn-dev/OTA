import type { OwnCommand } from './addOwnCommand';

import type { JobSchema } from '~shared/contract';

type Props = {
  jobs: Pick<JobSchema, 'id' | 'project' | 'state'>[];
  commands: OwnCommand[];
  project: string;
  shown: string | undefined;
};

/** What Ctrl+C stops: the one you look at, or else the newest. */
export const findOwnRunning = ({
  jobs,
  commands,
  project,
  shown,
}: Props): string | undefined => {
  const running = jobs.filter(
    (job) =>
      job.state === 'running' &&
      job.project === project &&
      commands.some(({ id }) => id === job.id)
  );
  return (running.find(({ id }) => id === shown) ?? running.at(-1))?.id;
};
