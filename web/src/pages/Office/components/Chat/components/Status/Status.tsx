import { useEffect, useRef, useState } from 'react';

import { Mascot } from '~/components/Mascot/Mascot';
import type { Pose } from '~/constants/mascots';

const CHEER_FOR = 1600;
const WORDS: Record<Pose, string> = {
  idle: '',
  work: 'Working',
  ask: 'Waiting for your answer',
  listen: 'Listening',
  sleep: '',
  cheer: '',
};

type Props = {
  pose: Exclude<Pose, 'cheer'>;
  answered: boolean;
  onStop?: () => void;
};

export const Status = ({ pose, answered, onStop }: Props) => {
  const [cheering, setCheering] = useState(false);
  const previous = useRef(pose);
  const latest = useRef(answered);
  latest.current = answered;

  useEffect(() => {
    const finished = previous.current === 'work' && pose === 'idle';
    previous.current = pose;
    if (!finished || !latest.current) return;
    setCheering(true);
    const timer = setTimeout(() => setCheering(false), CHEER_FOR);
    return () => {
      clearTimeout(timer);
      setCheering(false);
    };
  }, [pose]);

  return (
    <div className='status'>
      <Mascot name='claude' pose={cheering ? 'cheer' : pose} />
      <span role='status'>{WORDS[pose]}</span>
      {onStop && (
        <button type='button' className='button line' onClick={onStop}>
          Stop
        </button>
      )}
    </div>
  );
};
