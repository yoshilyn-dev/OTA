import { ProjectCard } from '../ProjectCard/ProjectCard';

import { Problem } from '~/components/Problem/Problem';
import { useOpenChatsQuery } from '~/hooks/queries/chatQueries';
import {
  useAddProject,
  useProjectsQuery,
} from '~/hooks/queries/projectQueries';
import { isSameFolder } from '~/utils/isSameFolder';

type Props = {
  hidden: boolean;
  selected: string | undefined;
  onOpen: (path: string) => void;
};

export const Projects = ({ hidden, selected, onOpen }: Props) => {
  const projects = useProjectsQuery();
  const openChats = useOpenChatsQuery();
  const add = useAddProject();

  const addFolder = () =>
    add.mutate(undefined, {
      onSuccess: (project) => project && onOpen(project.path),
    });

  return (
    <section className='projects' aria-label='Projects' hidden={hidden}>
      {projects.isPending && <p>Looking for your projects.</p>}
      {projects.isError && (
        <Problem
          text='Your projects could not be listed.'
          error={projects.error}
          onRetry={projects.refetch}
        />
      )}
      {add.isError && (
        <Problem text='That folder could not be added.' error={add.error} />
      )}
      <ul className='cards'>
        {projects.data?.map((project) => (
          <ProjectCard
            key={project.path}
            project={project}
            chats={
              openChats.data?.filter((chat) =>
                isSameFolder(project.path, chat.project)
              ) ?? []
            }
            selected={isSameFolder(project.path, selected)}
            onOpen={onOpen}
          />
        ))}
        <li>
          <button
            type='button'
            className='card add'
            disabled={add.isPending}
            onClick={addFolder}
          >
            <strong>Add a folder</strong>
            <span>Any folder on this computer</span>
          </button>
        </li>
      </ul>
    </section>
  );
};
