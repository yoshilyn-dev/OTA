import { type KeyboardEvent, useRef, useState } from 'react';

import { Pal } from '../Pal/Pal';
import { Motion } from '../Stage/components/Motion/Motion';
import { Stage } from '../Stage/Stage';

import { Asleep } from './components/Asleep/Asleep';
import { type BoardView, BoardViews } from './components/BoardViews/BoardViews';
import { LimitNote } from './components/LimitNote/LimitNote';
import { NoTeam } from './components/NoTeam/NoTeam';
import { StepTickets } from './components/StepTickets/StepTickets';
import { Ticket } from './components/Ticket/Ticket';
import { useCheer } from './hooks/useCheer';
import { useMail } from './hooks/useMail';

import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import { useBoardQuery } from '~/hooks/queries/boardQueries';
import { useSetupQuery } from '~/hooks/queries/setupQueries';
import { chooseMascot } from '~/utils/chooseMascot';
import { describeNearLimit } from '~/utils/describeNearLimit';
import { describeNeed } from '~/utils/describeNeed';
import type { Selected } from '~/utils/filterSaid';
import { findAgentOn } from '~/utils/findAgentOn';
import type { BoardTicket } from '~/utils/findTicketOf';
import { formatUntil } from '~/utils/formatUntil';
import { hasTeam } from '~/utils/hasTeam';
import { isLive } from '~/utils/isLive';
import type { SaidSchema } from '~shared/board';
import { isResting } from '~shared/isResting';
import { DONE } from '~shared/steps';

const NOTHING_SAID: SaidSchema[] = [];
const PAL_SCALE = 1;

type Props = {
  project: string;
  selected: Selected;
  onSelect: (selected: Selected) => void;
  onReplay: (ticket: number) => void;
  onSetup: () => void;
};

export const Board = ({
  project,
  selected,
  onSelect,
  onReplay,
  onSetup,
}: Props) => {
  const box = useRef<HTMLElement>(null);
  const { data: board, ...boardQuery } = useBoardQuery(project);
  const { data: setup, ...setupQuery } = useSetupQuery(project);
  const [view, setView] = useState<BoardView>('open');
  const findStep = (wanted: string) =>
    board?.steps.find(({ id }) => id === wanted);
  const done = findStep(DONE)?.count;
  const cheering = useCheer(done);
  useMail(box, board?.said ?? NOTHING_SAID);

  const failed = [setupQuery, boardQuery].find(({ isError }) => isError);
  if (!board || !setup) {
    return (
      <section className='board-page' aria-label='Board'>
        {failed && (
          <Problem
            text='The board could not be opened.'
            error={failed.error}
            onRetry={() => {
              boardQuery.refetch();
              setupQuery.refetch();
            }}
          />
        )}
      </section>
    );
  }
  const { flow } = setup;
  const { steps, routes } = flow;
  if (!hasTeam(flow)) {
    return (
      <section className='board-page' aria-label='Board'>
        <NoTeam project={project} onSetup={onSetup} />
      </section>
    );
  }

  const { paused } = board;
  // The board is only sent again a moment after the limit has started over.
  const limit =
    board.limit && board.limit.until > Date.now() ? board.limit : null;
  const restsUntil =
    !paused && limit && isResting(limit)
      ? formatUntil(limit.until, Date.now())
      : '';
  const selectTicket = (id: number) =>
    onSelect(
      selected?.kind === 'ticket' && selected.id === id
        ? null
        : { kind: 'ticket', id }
    );

  const renderPal = (agent: string, ticket: number, isAsking: boolean) => {
    const pose = isAsking ? 'ask' : 'work';
    const isSelected = selected?.kind === 'agent' && selected.name === agent;
    return (
      <Pal
        key={agent}
        agent={agent}
        ticket={ticket}
        scale={PAL_SCALE}
        mascot={chooseMascot(agent, flow)}
        pose={cheering ? 'cheer' : pose}
        selected={isSelected}
        about={`${isAsking ? 'waiting for you' : 'working'}, ticket ${ticket}`}
        onClick={() =>
          onSelect(isSelected ? null : { kind: 'agent', name: agent })
        }
      />
    );
  };
  const renderTicket = (ticket: BoardTicket) => {
    const { id, state } = ticket;
    const agent = findAgentOn(ticket, board);
    const need = describeNeed(ticket, board.asks);
    const route =
      routes.length > 1 && routes.find((one) => one.id === ticket.route);
    return (
      <Ticket
        key={id}
        ticket={ticket}
        route={route ? route.name : ''}
        need={need}
        nearLimit={describeNearLimit(ticket, flow)}
        restsUntil={state === 'waiting' ? restsUntil : ''}
        selected={selected?.kind === 'ticket' && selected.id === id}
        onSelect={selectTicket}
        onReplay={onReplay}
      >
        {agent && renderPal(agent, id, need !== '')}
      </Ticket>
    );
  };
  const renderStep = (id: string) => {
    const step = findStep(id);
    return (
      step && (
        <StepTickets
          key={id}
          project={project}
          step={step}
          onBoard={board.tickets}
          renderTicket={renderTicket}
        />
      )
    );
  };
  const all = board.steps.reduce((sum, { count }) => sum + count, 0);
  const open = all - (done ?? 0);
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && selected) onSelect(null);
  };

  return (
    <section
      ref={box}
      className='board-page'
      aria-label='Board'
      onKeyDown={handleKeyDown}
    >
      {paused && (
        <p className='rest' role='status'>
          Paused. Nothing new starts until you resume.
        </p>
      )}
      {!paused && limit && (
        <LimitNote
          project={project}
          limit={limit}
          pauseAt={flow.pauseAt}
          waiting={board.next}
        />
      )}
      <BoardViews
        view={view}
        counts={{ open, done: done ?? 0 }}
        onView={setView}
      />
      {view === 'open' && open === 0 ? (
        <div className='no-team'>
          <Mascot name='claude' pose='sleep' scale={3} />
          <h2>{all ? 'No open tickets' : 'No tickets yet'}</h2>
          <p>
            {all > 0 && 'All your tickets are done, and are under Done now. '}
            Type what you want in Live comms to start. It becomes a ticket, and
            you watch it move here.
          </p>
        </div>
      ) : view === 'open' ? (
        <Stage
          steps={steps}
          places={0}
          lit={(id) =>
            findStep(id)?.tickets.some((ticket) =>
              findAgentOn(ticket, board)
            ) ?? false
          }
          renderTitle={({ id, name }) => (
            <>
              {name} <span className='count'>{findStep(id)?.count || ''}</span>
            </>
          )}
          renderStep={(id) => (
            <>
              {renderStep(id)}
              {!findStep(id)?.tickets.some(isLive) && <Asleep />}
            </>
          )}
        />
      ) : (
        <Motion className='done-view'>
          {done ? renderStep(DONE) : <p>Nothing is done yet.</p>}
        </Motion>
      )}
    </section>
  );
};
