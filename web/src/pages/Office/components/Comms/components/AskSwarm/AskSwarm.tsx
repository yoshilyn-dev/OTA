import { useEffect, useRef } from 'react';

import { Amount } from '~/components/Amount/Amount';
import { FEWEST_AGENTS, MOST_AGENTS } from '~/constants/swarm';
import { useFocusBack } from '~/hooks/useFocusBack';
import { useSteadyClicks } from '~/hooks/useSteadyClicks';

type Props = {
  agents: number;
  isPending: boolean;
  /** Without it, the number can't be changed here. */
  onAgents?: (agents: number) => void;
  onNo: () => void;
  onStart: () => void;
};

export const AskSwarm = ({
  agents,
  isPending,
  onAgents,
  onNo,
  onStart,
}: Props) => {
  const keepSteady = useSteadyClicks('open');
  const no = useRef<HTMLButtonElement>(null);
  useFocusBack(isPending);
  const question = `${agents} agents will each build this. About ${agents} times more of your limit.`;

  useEffect(() => no.current?.focus(), []);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) onNo();
    };
    addEventListener('keydown', handleEscape);
    return () => removeEventListener('keydown', handleEscape);
  }, [isPending, onNo]);

  return (
    <fieldset
      className='ask-swarm'
      aria-label={question}
      disabled={isPending}
      onClickCapture={keepSteady}
    >
      <p>{question}</p>
      <div className='buttons'>
        {onAgents && (
          <Amount
            label='Agents'
            value={agents}
            min={FEWEST_AGENTS}
            max={MOST_AGENTS}
            onChange={onAgents}
          />
        )}
        <button ref={no} type='button' className='button line' onClick={onNo}>
          No
        </button>
        <button type='button' className='button' onClick={onStart}>
          Yes, start
        </button>
      </div>
    </fieldset>
  );
};
