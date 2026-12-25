import { useEffect, useState } from 'react';

import { Problem } from '~/components/Problem/Problem';
import { useRestart } from '~/hooks/queries/appQueries';
import type { VersionSchema } from '~shared/contract';

export const NewVersion = ({ version, next, mood }: VersionSchema) => {
  const [later, setLater] = useState('');
  const restart = useRestart();
  const { reset } = restart;
  // What went wrong is over once nobody works, or the build is complete.
  // biome-ignore lint/correctness/useExhaustiveDependencies: those are when
  useEffect(() => reset(), [mood, next?.id, reset]);
  if (!next || next.id === later) return null;

  const isBusy = mood === 'asking' || mood === 'working';
  const name =
    next.version === version ? 'A new version' : `Version ${next.version}`;
  const about = isBusy
    ? 'You can restart when nobody is working.'
    : mood === 'background'
      ? 'Restarting also stops what is still running.'
      : 'Restart to use it.';

  return (
    <div className='rest bar'>
      <p role='status'>{`${name} is ready. ${about}`}</p>
      <button
        type='button'
        className='button'
        disabled={isBusy || restart.isPending}
        onClick={() => restart.mutate()}
      >
        Restart
      </button>
      <button
        type='button'
        className='button line'
        onClick={() => setLater(next.id)}
      >
        Later
      </button>
      {restart.isError && (
        <Problem text='It could not restart.' error={restart.error} />
      )}
    </div>
  );
};
