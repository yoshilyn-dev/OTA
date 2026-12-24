import { type ComponentProps, useEffect, useRef, useState } from 'react';

import { Mascot } from '~/components/Mascot/Mascot';
import type { MascotName, Pose } from '~/constants/mascots';
import { JUMP_TAKES } from '~/utils/glide';
import { nameAgent } from '~shared/nameAgent';

type Props = Omit<ComponentProps<'button'>, 'className' | 'type'> & {
  agent: string;
  mascot: MascotName;
  pose: Pose;
  selected: boolean;
  about: string;
  nameless?: boolean;
  held?: boolean;
};

export const Pal = ({
  agent,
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
      data-key={`agent ${agent}`}
      aria-pressed={selected}
      {...events}
    >
      <Mascot name={mascot} pose={inAir || held ? 'cheer' : pose} scale={3} />
      <span className={nameless ? 'unseen' : 'pal-name'}>
        {nameAgent(agent)}
      </span>
      <span className='unseen'>{`, ${about}`}</span>
    </button>
  );
};
