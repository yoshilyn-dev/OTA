import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { AskSwarm } from '../AskSwarm/AskSwarm';
import { Brief } from '../Brief/Brief';
import { ThrowAway } from '../ThrowAway/ThrowAway';
import { Words } from '../Words/Words';

import { Problem } from '~/components/Problem/Problem';
import { SWARM_NEEDS_GIT } from '~/constants/swarm';
import { useStartSwarm, useTicketAction } from '~/hooks/queries/boardQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import { describeRounds } from '~/utils/describeRounds';
import { describeTicketHow } from '~/utils/describeTicketHow';
import { describeUsed } from '~/utils/describeUsed';
import type { BoardTicket } from '~/utils/findTicketOf';
import { nameStep } from '~/utils/nameStep';
import type { StepSchema, TicketSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { isInFolder } from '~shared/routes/listBlockers';
import { DONE } from '~shared/steps';

type Props = {
  project: string;
  steps: StepSchema[];
  ticket: BoardTicket;
  copies: boolean;
  onRun: (run: TicketSchema['runs'][number]) => void;
  onChanges: () => void;
  onAnswered: () => void;
  onShowAll: () => void;
};

export const TicketHead = ({
  project,
  steps,
  ticket,
  copies,
  onRun,
  onChanges,
  onAnswered,
  onShowAll,
}: Props) => {
  const { mutate, isPending, error } = useTicketAction(project, onAnswered);
  useFocusBack(isPending);
  const { id, title, step, state, rounds, brief, wish, checks } = ticket;
  const { runCount, tokens, canSwarm } = ticket;
  const runs = ticket.runs.filter(
    ({ chatId }, index) =>
      ticket.runs.findLastIndex((run) => run.chatId === chatId) === index
  );
  const back = describeRounds(rounds);
  const how = describeTicketHow(ticket);
  const [asking, setAsking] = useState(false);
  const [agents, setAgents] = useState(3);
  const swarmButton = useRef<HTMLButtonElement>(null);
  const swarm = useStartSwarm(() => {
    setAsking(false);
    onAnswered();
  });
  const closeSwarm = () => {
    swarm.reset();
    flushSync(() => setAsking(false));
    swarmButton.current?.focus();
  };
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
        {asking && canSwarm && copies ? (
          <AskSwarm
            agents={agents}
            isPending={swarm.isPending}
            onAgents={setAgents}
            onNo={closeSwarm}
            onStart={() => swarm.mutate({ project, agents, ticket: id })}
          />
        ) : (
          step !== DONE && (
            <ThrowAway
              project={project}
              ticket={id}
              together={ticket.discarded}
              copies={copies}
              onAnswered={onAnswered}
            >
              {canSwarm && (
                <button
                  ref={swarmButton}
                  type='button'
                  className='button quiet'
                  onClick={() => setAsking(true)}
                >
                  Swarm
                </button>
              )}
            </ThrowAway>
          )
        )}
      </div>
      {asking && canSwarm && !copies && <Problem text={SWARM_NEEDS_GIT} />}
      {swarm.error && (
        <Problem text='The swarm could not start.' error={swarm.error} />
      )}
      {(runCount > 0 || tokens > 0) && (
        <p className='used'>{`${describeUsed(runCount, tokens)} so far`}</p>
      )}
      {how && <p className='used'>{`Every agent uses ${how}`}</p>}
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
