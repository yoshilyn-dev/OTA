import { Picker } from '~/components/Picker/Picker';
import { Problem } from '~/components/Problem/Problem';
import {
  useBoardQuery,
  useBoardsQuery,
  usePauseBoard,
} from '~/hooks/queries/boardQueries';
import { useSetupQuery } from '~/hooks/queries/setupQueries';
import { describeMood } from '~/utils/describeMood';
import { hasTeam } from '~/utils/hasTeam';
import type { ProjectSchema } from '~shared/contract';

type Props = {
  project: string;
  projects: ProjectSchema[];
  canPause: boolean;
  onProject: (path: string) => void;
};

export const BoardTools = ({
  project,
  projects,
  canPause,
  onProject,
}: Props) => {
  const { data: board } = useBoardQuery(project);
  const { data: moods } = useBoardsQuery();
  const { data: setup } = useSetupQuery(project);
  const pause = usePauseBoard();
  const paused = board?.paused ?? false;

  return (
    <>
      <div className='board-tools'>
        <Picker
          label='Project'
          onBoard
          value={project}
          options={projects.map(({ path, name }) => ({
            value: path,
            name,
            about: describeMood(moods?.find((mood) => mood.project === path)),
          }))}
          onChange={onProject}
        />
        {canPause && board && (paused || (setup && hasTeam(setup.flow))) && (
          <button
            type='button'
            className='button line'
            disabled={pause.isPending}
            onClick={() => pause.mutate({ project, paused: !paused })}
          >
            {paused ? 'Resume all' : 'Pause all'}
          </button>
        )}
      </div>
      {pause.isError && (
        <Problem
          text={
            pause.variables.paused
              ? 'It could not be paused.'
              : 'It could not go on.'
          }
          error={pause.error}
        />
      )}
    </>
  );
};
