import { EFFORT_TEXT } from '~/constants/efforts';
import { nameModel } from '~/utils/nameModel';
import type { RunningWith } from '~shared/contract';

type Props = {
  title: string;
  projectName: string;
  running: RunningWith | null;
  onProject: () => void;
  onNewChat?: () => void;
  onBack?: () => void;
};

export const ChatHead = ({
  title,
  projectName,
  running,
  onProject,
  onNewChat,
  onBack,
}: Props) => (
  <header className='chat-head'>
    <h2 title={title}>{title}</h2>
    {onBack ? (
      <button type='button' className='button line' onClick={onBack}>
        Back to comms
      </button>
    ) : (
      onNewChat && (
        <button type='button' className='button line' onClick={onNewChat}>
          New chat
        </button>
      )
    )}
    <p>
      <button type='button' className='link' onClick={onProject}>
        {projectName}
      </button>
      {running && (
        <span>
          {`Running ${nameModel(running.model)}`}
          {running.effort && `, ${EFFORT_TEXT[running.effort].name} effort`}
        </span>
      )}
    </p>
  </header>
);
