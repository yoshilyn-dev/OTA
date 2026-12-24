import { Mascot } from '~/components/Mascot/Mascot';
import { choosePose } from '~/utils/choosePose';
import { describeFolder } from '~/utils/describeFolder';
import type { OpenChatSchema, ProjectSchema } from '~shared/contract';

type Props = {
  project: ProjectSchema;
  chats: OpenChatSchema[];
  selected: boolean;
  onOpen: (path: string) => void;
};

export const ProjectCard = ({ project, chats, selected, onOpen }: Props) => {
  const pose = choosePose(chats);
  return (
    <li>
      {chats.length > 0 && <Mascot name='claude' pose={pose} />}
      <button
        type='button'
        className={`card${chats.length ? ' now' : ''}`}
        aria-current={selected}
        onClick={() => onOpen(project.path)}
      >
        <strong>{project.name}</strong>
        <code>{project.path}</code>
        <span>{describeFolder(project)}</span>
        {pose === 'ask' && <b className='need'>Needs your answer</b>}
      </button>
    </li>
  );
};
