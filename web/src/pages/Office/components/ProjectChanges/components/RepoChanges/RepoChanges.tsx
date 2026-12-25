import { type ReactNode, useLayoutEffect, useSyncExternalStore } from 'react';

import { FileChange } from '../../../Changes/components/FileChange/FileChange';
import { CommitBox } from '../CommitBox/CommitBox';

import { Problem } from '~/components/Problem/Problem';
import {
  useLastGitWork,
  useProjectChangesQuery,
} from '~/hooks/queries/changesQueries';
import { changesStore } from '~/utils/changesStore';
import { countOpenFiles } from '~/utils/countOpenFiles';

type Props = { project: string; picker: ReactNode };

export const RepoChanges = ({ project, picker }: Props) => {
  const { data, ...query } = useProjectChangesQuery(project);
  const isBusy = useLastGitWork(project)?.status === 'pending';
  const files = data?.files;
  const ticked = useSyncExternalStore(
    changesStore.subscribe,
    () => changesStore.read(project).ticked
  );
  const open = countOpenFiles(files?.map(({ patch }) => patch) ?? []);
  const count = files?.length === 1 ? '1 file' : `${files?.length} files`;

  useLayoutEffect(() => {
    if (!files) return;
    changesStore.prune(
      project,
      files.map(({ path }) => path)
    );
  }, [project, files]);

  return (
    <>
      <div className='changes'>
        <header className='chat-head'>
          <h2>Changes</h2>
          {picker}
          {data?.isRepo && (
            <p>{data.branch ? `${data.branch}, ${count}` : count}</p>
          )}
        </header>
        {query.isPending && <p className='note'>Looking at the files.</p>}
        {query.isError && (
          <Problem
            text='The changes could not be read.'
            error={query.error}
            onRetry={query.refetch}
          />
        )}
        {data && !data.isRepo && (
          <p className='note'>This project is not a git repository.</p>
        )}
        {data?.isRepo && !data.files.length && (
          <p className='note'>Nothing has changed.</p>
        )}
        <ul>
          {files?.map((file, index) => (
            <FileChange key={file.path} file={file} isOpen={index < open}>
              <label className='tick'>
                <input
                  type='checkbox'
                  aria-label={file.path}
                  checked={ticked.includes(file.path)}
                  disabled={isBusy}
                  onChange={({ target }) =>
                    changesStore.setTicked(
                      project,
                      target.checked
                        ? [...ticked, file.path]
                        : ticked.filter((path) => path !== file.path)
                    )
                  }
                />
              </label>
            </FileChange>
          ))}
        </ul>
      </div>
      {data?.isRepo && (
        <CommitBox
          project={project}
          branch={data.branch}
          hasRemote={data.hasRemote}
          ticked={ticked}
        />
      )}
    </>
  );
};
