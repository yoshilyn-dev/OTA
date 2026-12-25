import { RepoChanges } from './components/RepoChanges/RepoChanges';

import { Picker } from '~/components/Picker/Picker';
import { useReposQuery } from '~/hooks/queries/changesQueries';
import { useStored } from '~/hooks/useStored';
import { chooseRepo } from '~/utils/chooseRepo';
import { nameFolder } from '~/utils/nameFolder';

type Props = { project: string };

export const ProjectChanges = ({ project }: Props) => {
  const { data: repos = [], isPending } = useReposQuery(project);
  const [last, setLast] = useStored<Record<string, string>>('office-repos');
  const folder = chooseRepo(repos, last?.[project]);
  const path = folder ? `${project}/${folder}` : project;
  const needsChoice = repos.length > 1 || folder !== '';

  return (
    <section className='project-changes' aria-label='Changes'>
      {!isPending && (
        <RepoChanges
          key={path}
          project={path}
          picker={
            needsChoice && (
              <Picker
                label='Repository'
                value={folder}
                options={repos
                  .toSorted((a, b) => Number(!a.changed) - Number(!b.changed))
                  .map(({ folder: value, changed }) => ({
                    value,
                    name: value || nameFolder(project),
                    about: changed
                      ? `${changed} changed ${changed === 1 ? 'file' : 'files'}`
                      : 'Nothing has changed',
                  }))}
                onChange={(next) => setLast({ ...last, [project]: next })}
              />
            )
          }
        />
      )}
    </section>
  );
};
