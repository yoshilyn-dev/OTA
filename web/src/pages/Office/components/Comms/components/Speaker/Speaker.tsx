import type { ReactNode } from 'react';

import { Mascot } from '~/components/Mascot/Mascot';
import { MascotPicture } from '~/components/MascotPicture/MascotPicture';
import type { MascotName, Pose } from '~/constants/mascots';
import { nameAgent } from '~shared/nameAgent';

type Props = {
  agent: string;
  mascot: MascotName;
  pose?: Pose;
  /** Without it, the agent talks while it works, to nobody. */
  to?: string;
  children: ReactNode;
};

export const Speaker = ({ agent, mascot, pose, to, children }: Props) => (
  <div className={pose === 'sleep' ? 'speaker asleep' : 'speaker'}>
    {pose ? (
      <Mascot name={mascot} pose={pose} />
    ) : (
      <MascotPicture name={mascot} />
    )}
    <div>
      <p className='speaker-names'>
        <b>{nameAgent(agent)}</b>
        {to && ` to ${to}`}
      </p>
      {children}
    </div>
  </div>
);
