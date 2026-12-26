import { useRef, useState } from 'react';

import { JobSide } from '../JobSide/JobSide';

import { JobTabs } from './components/JobTabs/JobTabs';
import { Output } from './components/Output/Output';

import { Problem } from '~/components/Problem/Problem';
import {
  useJobsQuery,
  useRemoveJob,
  useStartJob,
  useStopJob,
} from '~/hooks/queries/jobQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { useSteadyClicks } from '~/hooks/useSteadyClicks';
import type { OwnCommand } from '~/utils/addOwnCommand';
import { describeJob } from '~/utils/describeJob';
import { nameFolder } from '~/utils/nameFolder';

/** Nothing chosen shows the last command. */
export type ShownJob = { kind: 'job'; id: string } | { kind: 'new' } | null;

type Props = {
  project: string;
  isOpen: boolean;
  shown: ShownJob;
  commands: OwnCommand[];
  onOpen: (isOpen: boolean) => void;
  onShow: (shown: ShownJob) => void;
  onOwn: (command: OwnCommand) => void;
};

export const Jobs = ({
  project,
  isOpen,
  shown,
  commands,
  onOpen,
  onShow,
  onOwn,
}: Props) => {
  const { data: jobs = [], ...query } = useJobsQuery();
  const start = useStartJob();
  const stop = useStopJob();
  const remove = useRemoveJob();
  const [text, setText] = useState('');
  const drawer = useRef<HTMLElement>(null);
  const isPending = start.isPending || stop.isPending || remove.isPending;
  useFocusBack(isPending);
  const chosen = shown?.kind === 'job' ? shown.id : null;
  const job =
    shown?.kind === 'new'
      ? undefined
      : (jobs.find(({ id }) => id === chosen) ?? jobs.at(-1));
  const isOwn = commands.some(({ id }) => id === (chosen ?? job?.id));
  const isRunning = job?.state === 'running';
  const keepSteady = useSteadyClicks(String(isRunning));
  const error = start.error ?? stop.error ?? remove.error;

  const showJob = (id: string) => onShow({ kind: 'job', id });
  const showOwn = (command: OwnCommand) => {
    onOwn(command);
    showJob(command.id);
  };
  const runAgain = ({ project, folder, command }: NonNullable<typeof job>) =>
    start.mutate(
      { project, folder, command },
      {
        onSuccess: ({ id }) => (isOwn ? showOwn({ id, command }) : showJob(id)),
      }
    );
  const takeOff = (id: string) =>
    remove.mutate(id, {
      onSuccess: () => {
        onShow(null);
        drawer.current?.focus();
      },
    });

  return (
    <section
      ref={drawer}
      className={isOpen ? 'jobs open' : 'jobs'}
      tabIndex={-1}
      aria-label='Run'
    >
      <div className='job-bar'>
        <button
          type='button'
          className='job-toggle'
          aria-expanded={isOpen}
          onClick={() => onOpen(!isOpen)}
        >
          <svg viewBox='0 0 10 10' aria-hidden='true'>
            <path d='M1.5 6.75 5 3.25l3.5 3.5' />
          </svg>
          Run
        </button>
        <JobTabs
          jobs={jobs}
          selected={isOpen && job ? job.id : null}
          onSelect={(id) =>
            isOpen && id === job?.id ? onOpen(false) : showJob(id)
          }
        />
        <button
          type='button'
          className='job-new'
          aria-current={isOpen && !job && 'true'}
          onClick={() =>
            isOpen && !job ? onOpen(false) : onShow({ kind: 'new' })
          }
        >
          New command
        </button>
        <kbd>Ctrl J</kbd>
      </div>
      {isOpen && query.isError && (
        <Problem
          text='The commands could not be read.'
          error={query.error}
          onRetry={query.refetch}
        />
      )}
      {isOpen && (
        <div className='job-body'>
          {(!job || isOwn) && !query.isPending && (
            <JobSide
              key={project}
              project={project}
              text={text}
              commands={commands}
              shown={job?.id}
              onText={setText}
              onOwn={showOwn}
              onSelect={(id) => {
                showJob(id);
                drawer.current?.focus();
              }}
            />
          )}
          {job && (
            <div className='job-panel'>
              <header>
                <div>
                  <code>{job.command}</code>
                  <p role='status'>
                    {`${describeJob(job)}, in ${nameFolder(job.folder || job.project)}`}
                  </p>
                </div>
                <button
                  type='button'
                  className='button'
                  disabled={isPending}
                  onClickCapture={keepSteady}
                  onClick={() =>
                    isRunning ? stop.mutate(job.id) : runAgain(job)
                  }
                >
                  {isRunning ? 'Stop' : 'Run again'}
                </button>
                {!isRunning && (
                  <button
                    type='button'
                    className='button line'
                    disabled={isPending}
                    onClick={() => takeOff(job.id)}
                  >
                    Remove
                  </button>
                )}
              </header>
              {error && <Problem text='That did not work.' error={error} />}
              <Output key={job.id} id={job.id} isRunning={isRunning} />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
