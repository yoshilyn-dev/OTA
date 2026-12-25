import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { describeJob } from '~/utils/describeJob';
import { nameCommand } from '~/utils/nameCommand';
import { nameFolder } from '~/utils/nameFolder';
import type { JobSchema } from '~shared/contract';

const ICON = { done: 'tick', failed: 'cross' } as const;

type Props = {
  jobs: JobSchema[];
  selected: string;
  onSelect: (id: string) => void;
};

export const JobTabs = ({ jobs, selected, onSelect }: Props) => (
  <nav className='job-tabs' aria-label='Commands'>
    {jobs.map((job) => {
      const { id, state, project, folder, command } = job;
      return (
        <button
          key={id}
          type='button'
          title={command}
          aria-current={id === selected && 'true'}
          onClick={() => onSelect(id)}
        >
          {state === 'done' || state === 'failed' ? (
            <PixelIcon name={ICON[state]} scale={1} />
          ) : (
            <i className={`job-light ${state}`} />
          )}
          <b>{nameCommand(command)}</b>
          <small>{nameFolder(folder || project)}</small>
          <span className='unseen'>{describeJob(job)}</span>
        </button>
      );
    })}
  </nav>
);
