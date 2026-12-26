import { Prompt } from './components/Prompt/Prompt';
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
import type { OwnCommand } from '~/utils/addOwnCommand';
import { findOwnRunning } from '~/utils/findOwnRunning';
import { nameFolder } from '~/utils/nameFolder';

type Props = {
  project: string;
  text: string;
  commands: OwnCommand[];
  /** The command whose output stands beside it. */
  shown: string | undefined;
  onText: (text: string) => void;
  onSelect: (id: string) => void;
  onOwn: (command: OwnCommand) => void;
};

export const JobSide = ({
  project,
  text,
  commands,
  shown,
  onText,
  onSelect,
  onOwn,
}: Props) => {
  const { data: folders, ...query } = useScriptsQuery(project);
  const { data: jobs = [] } = useJobsQuery();
  const start = useStartJob();
  const startOwn = useStartJob(({ id, command }) => {
    onText('');
    onOwn({ id, command });
  });
  const stop = useStopJob();
  const [stored, setFolder] = useStored<string>(`office-folder-${project}`);
  const isStarting = start.isPending || startOwn.isPending;
  useFocusBack(isStarting || stop.isPending);

  const usual = folders?.find(({ scripts }) => scripts.length) ?? folders?.[0];
  const open = folders?.find(({ folder }) => folder === stored) ?? usual;
  const folder = open?.folder ?? '';
  const scripts = open?.scripts ?? [];

  const run = (command: string) =>
    start.mutate(
      { project, folder, command },
      { onSuccess: ({ id }) => onSelect(id) }
    );
  const runOwn = () => {
    const command = text.trim();
    if (!command || isStarting) return;
    start.reset();
    stop.reset();
    startOwn.mutate({ project, folder, command });
  };
  const running = findOwnRunning({ jobs, commands, project, shown });
  const error = startOwn.error ?? start.error ?? stop.error;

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
        <Prompt
          folder={nameFolder(folder || project)}
          text={text}
          commands={commands}
          onText={onText}
          onRun={runOwn}
          onStop={running ? () => stop.mutate(running) : undefined}
        />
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
            const running = jobs.find(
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
                isDisabled={running ? stop.isPending : isStarting}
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
