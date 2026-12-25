import { useLayoutEffect, useRef } from 'react';

import { describeJob } from '~/utils/describeJob';
import { nameCommand } from '~/utils/nameCommand';
import { nameFolder } from '~/utils/nameFolder';
import type { JobSchema } from '~shared/contract';

const MARK = {
  running: <circle cx='5' cy='5' r='4' />,
  stopped: <circle cx='5' cy='5' r='3.25' />,
  done: <path d='M1 5.5 3.75 8.25 9 2' />,
  failed: <path d='M5 .5V6m0 2v1.5' />,
};

type Props = {
  jobs: JobSchema[];
  selected: string | null;
  onSelect: (id: string) => void;
};

export const JobTabs = ({ jobs, selected, onSelect }: Props) => {
  const row = useRef<HTMLElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another one can be out of sight
  useLayoutEffect(() => {
    row.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);

  return (
    <nav
      ref={row}
      className='job-tabs'
      aria-label='Commands'
      // A mouse wheel only goes up and down.
      onWheel={({ currentTarget, deltaY }) => {
        currentTarget.scrollLeft += deltaY;
      }}
    >
      {jobs.map((job) => {
        const { id, state, project, folder, command } = job;
        const name = nameCommand(command);
        const place = nameFolder(folder || project);
        return (
          <button
            key={id}
            type='button'
            title={`${command}, in ${place}`}
            aria-current={id === selected ? 'true' : undefined}
            onClick={() => onSelect(id)}
          >
            <svg className={state} viewBox='0 0 10 10' aria-hidden='true'>
              {MARK[state]}
            </svg>
            <b>{name}</b>
            <small>{place}</small>
            <span className='unseen'>{describeJob(job)}</span>
          </button>
        );
      })}
    </nav>
  );
};
