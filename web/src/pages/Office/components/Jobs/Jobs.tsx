import { useRef } from 'react';

import { JobTabs } from './components/JobTabs/JobTabs';
import { Output } from './components/Output/Output';

import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import {
  useJobsQuery,
  useRemoveJob,
  useStartJob,
  useStopJob,
} from '~/hooks/queries/jobQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { useSteadyClicks } from '~/hooks/useSteadyClicks';
import { describeJob } from '~/utils/describeJob';
import { nameFolder } from '~/utils/nameFolder';

type Props = {
  selected: string | null;
  onSelect: (id: string | null) => void;
};

export const Jobs = ({ selected, onSelect }: Props) => {
  const { data: jobs, ...query } = useJobsQuery();
  const start = useStartJob();
  const stop = useStopJob();
  const remove = useRemoveJob();
  const page = useRef<HTMLElement>(null);
  const isPending = start.isPending || stop.isPending || remove.isPending;
  useFocusBack(isPending);
  const job = jobs?.find(({ id }) => id === selected) ?? jobs?.at(-1);
  const keepSteady = useSteadyClicks(String(job?.state === 'running'));

  if (query.isError) {
    return (
      <Problem
        text='The commands could not be read.'
        error={query.error}
        onRetry={query.refetch}
      />
    );
  }
  if (!jobs) return null;
  if (!job) {
    return (
      <section ref={page} className='no-team' tabIndex={-1} aria-label='Run'>
        <Mascot name='claude' pose='sleep' scale={3} />
        <h2>Nothing is running</h2>
        <p>
          Start a script on the right, or type a command of your own. You see
          here what it says.
        </p>
      </section>
    );
  }
  const { id, project, folder, command, state } = job;
  const isRunning = state === 'running';
  const error = start.error ?? stop.error ?? remove.error;
  const runAgain = () =>
    start.mutate(
      { project, folder, command },
      { onSuccess: (next) => onSelect(next.id) }
    );
  const takeOff = () =>
    remove.mutate(id, {
      onSuccess: () => {
        onSelect(null);
        page.current?.focus();
      },
    });

  return (
    <section ref={page} className='jobs' tabIndex={-1} aria-label='Run'>
      <JobTabs jobs={jobs} selected={id} onSelect={onSelect} />
      <div className='job-panel'>
        <header>
          <div>
            <code>{command}</code>
            <p role='status'>
              {`${describeJob(job)}, in ${nameFolder(folder || project)}`}
            </p>
          </div>
          <button
            type='button'
            className='button'
            disabled={isPending}
            onClickCapture={keepSteady}
            onClick={() => (isRunning ? stop.mutate(id) : runAgain())}
          >
            {isRunning ? 'Stop' : 'Run again'}
          </button>
          {!isRunning && (
            <button
              type='button'
              className='button line'
              disabled={isPending}
              onClick={takeOff}
            >
              Remove
            </button>
          )}
        </header>
        {error && <Problem text='That did not work.' error={error} />}
        <Output key={id} id={id} isRunning={isRunning} />
      </div>
    </section>
  );
};
