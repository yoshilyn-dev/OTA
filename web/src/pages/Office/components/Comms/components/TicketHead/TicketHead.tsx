import { Brief } from '../Brief/Brief';
import { ThrowAway } from '../ThrowAway/ThrowAway';
import { Words } from '../Words/Words';

import { Problem } from '~/components/Problem/Problem';
import { useTicketAction } from '~/hooks/queries/boardQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { describeRounds } from '~/utils/describeRounds';
import { describeUsed } from '~/utils/describeUsed';
import type { BoardTicket } from '~/utils/findTicketOf';
import { listRequest } from '~/utils/listRequest';
import { nameStep } from '~/utils/nameStep';
import type { BoardSchema, StepSchema, TicketSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { isInFolder } from '~shared/routes/listBlockers';
import { DONE } from '~shared/steps';

type Props = {
  project: string;
  board: BoardSchema;
  steps: StepSchema[];
  ticket: BoardTicket;
  onRun: (run: TicketSchema['runs'][number]) => void;
  onChanges: () => void;
  onAnswered: () => void;
  onShowAll: () => void;
};

export const TicketHead = ({
  project,
  board,
  steps,
  ticket,
  onRun,
  onChanges,
  onAnswered,
  onShowAll,
}: Props) => {
  const { mutate, isPending, error } = useTicketAction(project, onAnswered);
  useFocusBack(isPending);
  const { tickets, copies } = board;
  const { id, title, step, state, rounds, brief, wish, checks } = ticket;
  const { runCount, tokens } = ticket;
  const runs = ticket.runs.filter(
    ({ chatId }, index) =>
      ticket.runs.findLastIndex((run) => run.chatId === chatId) === index
  );
  const back = describeRounds(rounds);
  const hasChanges = copies && isInFolder(ticket, steps);

  return (
    <header className='comms-head'>
      <div className='comms-title'>
        <h2>{`Ticket ${id}`}</h2>
        {state === 'working' && (
          <button
            type='button'
            className='button line'
            disabled={isPending}
            onClick={() => mutate({ action: 'stopTicket', ticket: id })}
          >
            Stop
          </button>
        )}
        <button type='button' className='button line' onClick={onShowAll}>
          Show all
        </button>
      </div>
      {error && <Problem text='It could not be stopped.' error={error} />}
      <h3>{title}</h3>
      <div className='ticket-step'>
        <p>
          {nameStep(step, steps)}
          {back && `. ${back}`}
        </p>
        {step !== DONE && (
          <ThrowAway
            project={project}
            ticket={id}
            together={listRequest(tickets, ticket.request)}
            copies={copies}
            onAnswered={onAnswered}
          />
        )}
      </div>
      {(runCount > 0 || tokens > 0) && (
        <p className='used'>{`${describeUsed(runCount, tokens)} so far`}</p>
      )}
      <Brief key={id} text={brief || wish} />
      {checks.length > 0 && (
        <ul className='check-list'>
          {checks.map(({ text, state }, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the checks never change place
            <li key={index}>
              <i className={state} aria-hidden='true' />
              <span>
                <Words text={text} />
                {state !== 'open' && (
                  <span className={state === 'failed' ? '' : 'unseen'}>
                    {state === 'failed' ? ' (failed)' : ' (passed)'}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {runs.length > 0 && (
        <div className='ticket-links'>
          {runs.map((run, index) => {
            const earlier = runs
              .slice(0, index)
              .filter(({ agent }) => agent === run.agent).length;
            return (
              <button
                key={run.chatId}
                type='button'
                className='chip'
                onClick={() => onRun(run)}
              >
                {`What ${nameAgent(run.agent)} did${earlier ? ` (${earlier + 1})` : ''}`}
              </button>
            );
          })}
          {hasChanges && (
            <button type='button' className='chip' onClick={onChanges}>
              See the changes
            </button>
          )}
        </div>
      )}
    </header>
  );
};
