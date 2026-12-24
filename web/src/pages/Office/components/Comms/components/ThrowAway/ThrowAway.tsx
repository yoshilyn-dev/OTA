import { type ReactNode, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Problem } from '~/components/Problem/Problem';
import { useTicketAction } from '~/hooks/queries/boardQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { useSteadyClicks } from '~/hooks/useSteadyClicks';
import type { BoardTicket } from '~/utils/findTicketOf';
import { joinWords } from '~/utils/joinWords';

type Props = {
  project: string;
  ticket: number;
  together: BoardTicket[];
  copies: boolean;
  onAnswered: () => void;
  children?: ReactNode;
};

export const ThrowAway = ({
  project,
  ticket,
  together,
  copies,
  onAnswered,
  children,
}: Props) => {
  const action = useTicketAction(project, onAnswered);
  const [sure, setSure] = useState(false);
  const keepSteady = useSteadyClicks(String(sure));
  const next = useRef<HTMLButtonElement>(null);
  useFocusBack(action.isPending);

  const show = (question: boolean) => {
    flushSync(() => setSure(question));
    next.current?.focus();
  };

  return (
    <fieldset
      className='throw-away'
      disabled={action.isPending}
      onClickCapture={keepSteady}
    >
      {sure ? (
        <>
          <p>
            {`This throws away ${joinWords(together.map(({ id }) => id))}.`}
            {!copies && ' What they changed in your folder stays.'}
          </p>
          <div className='buttons'>
            <button
              ref={next}
              type='button'
              className='button line'
              onClick={() => {
                action.reset();
                show(false);
              }}
            >
              Keep it
            </button>
            <button
              type='button'
              className='button'
              onClick={() => action.mutate({ action: 'discardTicket', ticket })}
            >
              Yes, throw it away
            </button>
          </div>
          {action.error && (
            <Problem text='It could not be thrown away.' error={action.error} />
          )}
        </>
      ) : (
        <div className='buttons'>
          {children}
          <button
            ref={next}
            type='button'
            className='button quiet'
            onClick={() => show(true)}
          >
            Throw it away
          </button>
        </div>
      )}
    </fieldset>
  );
};
