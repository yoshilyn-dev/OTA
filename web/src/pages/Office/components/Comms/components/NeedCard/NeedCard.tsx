import { Brief } from '../Brief/Brief';
import { ThrowAway } from '../ThrowAway/ThrowAway';

import { Problem } from '~/components/Problem/Problem';
import { useTicketAction } from '~/hooks/queries/boardQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { askToGo } from '~/utils/askToGo';
import { describeUsed } from '~/utils/describeUsed';
import type { BoardTicket } from '~/utils/findTicketOf';
import type { StepSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { findKind } from '~shared/routes/findKind';

type Props = {
  project: string;
  steps: StepSchema[];
  ticket: BoardTicket;
  copies: boolean;
  onAnswered: () => void;
};

export const NeedCard = ({
  project,
  steps,
  ticket,
  copies,
  onAnswered,
}: Props) => {
  const { mutate, isPending, error } = useTicketAction(project, onAnswered);
  useFocusBack(isPending);
  const { id, title, need, agent, rounds, brief, problem } = ticket;
  const isSpec = findKind(steps, ticket.step) === 'spec';
  const who = agent ? nameAgent(agent) : 'The review';
  const canRetry = Boolean(ticket.next ?? ticket.home);
  const used = describeUsed(
    ticket.runCount - ticket.runsFrom,
    ticket.tokens - ticket.tokensFrom
  );
  const since = ticket.runsFrom ? 'since it last stopped' : 'so far';
  const act = (action: 'passTicket' | 'retryTicket') =>
    mutate({ action, ticket: id });
  const ending = {
    project,
    ticket: id,
    together: ticket.discarded,
    copies,
    onAnswered,
  };

  return (
    <fieldset disabled={isPending}>
      {need === 'go' && (
        <>
          <h3>{askToGo(ticket, ticket.together, steps)}</h3>
          <p>{title}</p>
          {isSpec && brief && <Brief text={brief} />}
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
          <h3>
            {rounds
              ? `${who} sent ticket ${id} back ${rounds === 1 ? 'once' : `${rounds} times`}. What now?`
              : `${who} did not pass ticket ${id}. What now?`}
          </h3>
          <p>{title}</p>
          <ThrowAway {...ending}>
            {canRetry && (
              <button
                type='button'
                className='button'
                onClick={() => act('retryTicket')}
              >
                Try once more
              </button>
            )}
            <button
              type='button'
              className={canRetry ? 'button line' : 'button'}
              onClick={() => act('passTicket')}
            >
              Take it as it is
            </button>
          </ThrowAway>
          <small>Or type below what should be different.</small>
        </>
      )}
      {need === 'limit' && (
        <>
          <h3>{`Ticket ${id} stopped to ask you`}</h3>
          <p className='stuck'>{problem}</p>
          <p className='used'>{`${used} ${since}`}</p>
          <ThrowAway {...ending}>
            <button
              type='button'
              className='button'
              onClick={() => act('retryTicket')}
            >
              Go on
            </button>
          </ThrowAway>
          <small>Or type below what should change.</small>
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
