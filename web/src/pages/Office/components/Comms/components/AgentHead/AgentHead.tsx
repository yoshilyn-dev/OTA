import { Mascot } from '~/components/Mascot/Mascot';
import type { MascotName, Pose } from '~/constants/mascots';
import { nameAgent } from '~shared/nameAgent';

type Props = {
  agent: string;
  description: string;
  mascot: MascotName;
  pose: Pose;
  onEdit: () => void;
  onShowAll: () => void;
};

export const AgentHead = ({
  agent,
  description,
  mascot,
  pose,
  onEdit,
  onShowAll,
}: Props) => (
  <header className='comms-head'>
    <div className='portrait'>
      <Mascot name={mascot} pose={pose} scale={3} />
      <div>
        <h2>{nameAgent(agent)}</h2>
        {description && <p>{description}</p>}
      </div>
    </div>
    <div className='buttons'>
      <button type='button' className='button line' onClick={onEdit}>
        Edit agent
      </button>
      <button type='button' className='button line' onClick={onShowAll}>
        Show all
      </button>
    </div>
  </header>
);
