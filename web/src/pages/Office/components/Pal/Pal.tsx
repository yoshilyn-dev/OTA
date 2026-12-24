import {
  type ComponentProps,
  type CSSProperties,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Mascot } from '~/components/Mascot/Mascot';
import type { MascotName, Pose } from '~/constants/mascots';
import { JUMP_TAKES } from '~/utils/glide';
import { nameAgent } from '~shared/nameAgent';

type Props = Omit<ComponentProps<'button'>, 'className' | 'type'> & {
  agent: string;
  /** The card it stands on, if it does. */
  ticket?: number;
  scale?: 1 | 2 | 3;
  mascot: MascotName;
  pose: Pose;
  selected: boolean;
  about: string;
  nameless?: boolean;
  held?: boolean;
};

export const Pal = ({
  agent,
  ticket,
  scale = 3,
  mascot,
  pose,
  selected,
  about,
  nameless,
  held,
  ...events
}: Props) => {
  const button = useRef<HTMLButtonElement>(null);
  const [inAir, setInAir] = useState(false);

  useEffect(() => {
    if (!button.current?.getAnimations().length) return;
    setInAir(true);
    const timer = setTimeout(() => setInAir(false), JUMP_TAKES);
    return () => clearTimeout(timer);
  }, []);

  const classes = [
    'pal',
    inAir && 'air',
    held && 'held',
    pose === 'cheer' && 'cheer',
  ];
  return (
    <button
      ref={button}
      type='button'
      className={classes.filter(Boolean).join(' ')}
      style={{ '--scale': scale } as CSSProperties}
      data-key={ticket ? `agent ${agent} ${ticket}` : `agent ${agent}`}
      data-agent={agent}
      aria-pressed={selected}
      {...events}
    >
      <Mascot
        name={mascot}
        pose={inAir || held ? 'cheer' : pose}
        scale={scale}
      />
      <span className={nameless ? 'unseen' : 'pal-name'}>
        {nameAgent(agent)}
      </span>
      <span className='unseen'>{`, ${about}`}</span>
    </button>
  );
};
