import { Brief } from '../Brief/Brief';
import { ThrowAway } from '../ThrowAway/ThrowAway';

import { Problem } from '~/components/Problem/Problem';
import { useTicketAction } from '~/hooks/queries/boardQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import type { BoardTicket } from '~/utils/findTicketOf';
import type { StepSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';

const READY: Partial<Record<StepSchema, string>> = {
  spec: 'The spec is ready',
  todo: 'The work is planned',
  doing: 'The work is built',
};

type Props = {
  project: string;
  ticket: BoardTicket;
  together: BoardTicket[];
  copies: boolean;
  onAnswered: () => void;
};

export const NeedCard = ({
  project,
  ticket,
  together,
  copies,
  onAnswered,
}: Props) => {
  const { mutate, isPending, error } = useTicketAction(project, onAnswered);
  useFocusBack(isPending);
  const { id, title, step, need, agent, rounds, brief, problem } = ticket;
  const act = (action: 'passTicket' | 'retryTicket') =>
    mutate({ action, ticket: id });
  const ending = { project, ticket: id, together, copies, onAnswered };

  return (
    <fieldset disabled={isPending}>
      {need === 'go' && (
        <>
          <h3>{`${READY[step] ?? 'This step is done'}. Go on with ticket ${id}?`}</h3>
          <p>{title}</p>
          {step === 'spec' && brief && <Brief text={brief} />}
          <div className='buttons'>
            <button
              type='button'
              className='button'
              onClick={() => act('passTicket')}
            >
              Go on
            </button>
          </div>
          <small>Or type below what should change.</small>
        </>
      )}
      {need === 'rounds' && (
        <>
          <h3>{`Review sent ${id} back ${rounds} times. What now?`}</h3>
          <p>{title}</p>
          <ThrowAway {...ending}>
            <button
              type='button'
              className='button'
              onClick={() => act('retryTicket')}
            >
              Try once more
            </button>
            <button
              type='button'
              className='button line'
              onClick={() => act('passTicket')}
            >
              Take it as it is
            </button>
          </ThrowAway>
          <small>Or type below what should be different.</small>
        </>
      )}
      {need === 'stuck' && (
        <>
          <h3>{`${agent ? nameAgent(agent) : `Ticket ${id}`} got stuck`}</h3>
          <p className='stuck'>{problem}</p>
          <ThrowAway {...ending}>
            <button
              type='button'
              className='button'
              onClick={() => act('retryTicket')}
            >
              Try again
            </button>
          </ThrowAway>
        </>
      )}
      {error && <Problem text='That did not work.' error={error} />}
    </fieldset>
  );
};
