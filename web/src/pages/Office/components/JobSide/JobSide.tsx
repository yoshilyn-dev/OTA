import type { FormEvent } from 'react';

import { Script } from './components/Script/Script';

import { Picker } from '~/components/Picker/Picker';
import { Problem } from '~/components/Problem/Problem';
import {
  useJobsQuery,
  useScriptsQuery,
  useStartJob,
  useStopJob,
} from '~/hooks/queries/jobQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { useStored } from '~/hooks/useStored';
import { nameFolder } from '~/utils/nameFolder';

type Props = {
  project: string;
  text: string;
  onText: (text: string) => void;
  onSelect: (id: string) => void;
};

export const JobSide = ({ project, text, onText, onSelect }: Props) => {
  const { data: folders, ...query } = useScriptsQuery(project);
  const { data: jobs } = useJobsQuery();
  const start = useStartJob();
  const stop = useStopJob();
  const [stored, setFolder] = useStored<string>(`office-folder-${project}`);
  useFocusBack(start.isPending || stop.isPending);

  const usual = folders?.find(({ scripts }) => scripts.length) ?? folders?.[0];
  const open = folders?.find(({ folder }) => folder === stored) ?? usual;
  const folder = open?.folder ?? '';
  const scripts = open?.scripts ?? [];

  const run = (command: string, onSuccess?: () => void) =>
    start.mutate(
      { project, folder, command },
      {
        onSuccess: ({ id }) => {
          onSelect(id);
          onSuccess?.();
        },
      }
    );
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) run(text, () => onText(''));
  };
  const error = start.error ?? stop.error;

  return (
    <section className='setup-side job-side' aria-label='Start a command'>
      <div>
        {folders && folders.length > 1 && (
          <div className='field across'>
            <span>Folder</span>
            <Picker
              label='Folder'
              opens='up'
              value={folder}
              options={folders.map((each) => {
                const { length } = each.scripts;
                return {
                  value: each.folder,
                  name: each.folder || nameFolder(project),
                  about: length
                    ? `${length} script${length === 1 ? '' : 's'}`
                    : 'No scripts',
                };
              })}
              onChange={setFolder}
            />
          </div>
        )}
        <form className='field' onSubmit={handleSubmit}>
          <label htmlFor='own-command'>Your own command</label>
          <div className='own-command'>
            <input
              id='own-command'
              value={text}
              placeholder='npm install'
              autoComplete='off'
              spellCheck={false}
              onChange={({ target }) => onText(target.value)}
            />
            <button
              type='submit'
              className='button'
              disabled={!text.trim() || start.isPending}
            >
              Run
            </button>
          </div>
          <small>You can’t answer it when it asks something.</small>
        </form>
        {error && <Problem text='That did not work.' error={error} />}
        <p className='note'>Quitting Office also stops these commands.</p>
      </div>
      <div>
        <h3>Scripts</h3>
        {query.isError && (
          <Problem
            text='The scripts could not be read.'
            error={query.error}
            onRetry={query.refetch}
          />
        )}
        {open && !scripts.length && (
          <p>
            There is no <code>package.json</code> with scripts in this folder.
          </p>
        )}
        <ul className='scripts'>
          {scripts.map(({ name, does, command }) => {
            const running = jobs?.find(
              (job) =>
                job.state === 'running' &&
                job.project === project &&
                job.folder === folder &&
                job.command === command
            );
            return (
              <Script
                key={name}
                name={name}
                does={does}
                isRunning={Boolean(running)}
                isDisabled={running ? stop.isPending : start.isPending}
                onClick={() =>
                  running ? stop.mutate(running.id) : run(command)
                }
              />
            );
          })}
        </ul>
      </div>
    </section>
  );
};
