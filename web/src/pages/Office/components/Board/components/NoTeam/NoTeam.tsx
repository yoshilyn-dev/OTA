import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import { useStartTeam } from '~/hooks/queries/setupQueries';

type Props = { project: string; onSetup: () => void };

export const NoTeam = ({ project, onSetup }: Props) => {
  const startTeam = useStartTeam();
  return (
    <div className='no-team'>
      <Mascot name='claude' pose='sleep' scale={3} />
      <h2>Nobody works here yet</h2>
      <p>
        A team takes what you want from a first idea to finished work, and you
        watch it happen here.
      </p>
      <div className='buttons'>
        <button
          type='button'
          className='button'
          disabled={startTeam.isPending}
          onClick={() => startTeam.mutate({ project })}
        >
          Start with the usual five
        </button>
        <button type='button' className='button line' onClick={onSetup}>
          Choose them yourself
        </button>
      </div>
      <small>
        This adds md files to <code>.claude/agents</code>, and uses the agents
        you already have where they fit.
      </small>
      {startTeam.isError && (
        <Problem text='The team could not start.' error={startTeam.error} />
      )}
    </div>
  );
};
