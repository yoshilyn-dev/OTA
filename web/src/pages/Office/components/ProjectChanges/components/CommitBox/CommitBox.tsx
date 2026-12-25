import { useId, useSyncExternalStore } from 'react';

import { Problem } from '~/components/Problem/Problem';
import { useGitWork, useLastGitWork } from '~/hooks/queries/changesQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { changesStore } from '~/utils/changesStore';
import { describeGitWork } from '~/utils/describeGitWork';

const LONGEST = 5000;

type Props = {
  project: string;
  branch: string | null;
  hasRemote: boolean;
  ticked: string[];
};

export const CommitBox = ({ project, branch, hasRemote, ticked }: Props) => {
  const reasonId = useId();
  const message = useSyncExternalStore(
    changesStore.subscribe,
    () => changesStore.read(project).message
  );
  const { mutate } = useGitWork(project);
  const last = useLastGitWork(project);
  const isBusy = last?.status === 'pending';
  useFocusBack(isBusy);

  const words = message.trim();
  const noBranch =
    branch === null && 'Git is not on a branch here, so it can’t push.';
  const reason = hasRemote ? noBranch : 'This project has no remote.';

  const commit = () =>
    mutate({ kind: 'commit', paths: ticked, message: words });

  return (
    <div className='composer-area'>
      {last?.status === 'error' && (
        <Problem
          text={
            last.variables?.kind === 'push'
              ? 'It could not be pushed.'
              : 'It could not be committed.'
          }
          error={last.error}
        />
      )}
      <p className='note' role='status'>
        {last && describeGitWork(last)}
      </p>
      <div className='composer'>
        <textarea
          rows={1}
          aria-label='Commit message'
          placeholder='Say what changed'
          maxLength={LONGEST}
          value={message}
          readOnly={isBusy}
          onChange={({ target }) =>
            changesStore.setMessage(project, target.value)
          }
        />
        <div className='composer-row'>
          <p id={reasonId} className='note'>
            {reason}
          </p>
          <div>
            <button
              type='button'
              className='button line'
              aria-describedby={reasonId}
              disabled={isBusy || Boolean(reason)}
              onClick={() => mutate({ kind: 'push' })}
            >
              Push
            </button>
            <button
              type='button'
              className='button'
              disabled={isBusy || !ticked.length || !words}
              onClick={commit}
            >
              Commit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
