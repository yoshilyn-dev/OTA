import { type KeyboardEvent, useRef } from 'react';

import { Pal } from '../Pal/Pal';
import { Stage } from '../Stage/Stage';

import { LimitNote } from './components/LimitNote/LimitNote';
import { NoTeam } from './components/NoTeam/NoTeam';
import { Ticket } from './components/Ticket/Ticket';
import { useCheer } from './hooks/useCheer';
import { useMail } from './hooks/useMail';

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
import { listTickets } from '~/utils/listTickets';
import type { SaidSchema } from '~shared/board';
import { isResting } from '~shared/isResting';
import { listBlockers } from '~shared/routes/listBlockers';
import { listHolders } from '~shared/routes/listHolders';

const NO_TICKETS: BoardTicket[] = [];
const NOTHING_SAID: SaidSchema[] = [];
const PAL_SCALE = 1;

type Props = {
  project: string;
  selected: Selected;
  onSelect: (selected: Selected) => void;
  onSetup: () => void;
};

export const Board = ({ project, selected, onSelect, onSetup }: Props) => {
  const box = useRef<HTMLElement>(null);
  const { data: board, ...boardQuery } = useBoardQuery(project);
  const { data: setup, ...setupQuery } = useSetupQuery(project);
  const tickets = board?.tickets ?? NO_TICKETS;
  const cheering = useCheer(tickets);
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
  const listFirst = (ticket: BoardTicket) => [
    ...listBlockers(ticket, tickets, steps),
    ...(board.copies ? [] : listHolders(ticket, tickets, steps)),
  ];
  const next = tickets.filter(
    (ticket) => ticket.state === 'waiting' && !listFirst(ticket).length
  );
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
        waitsFor={listFirst(ticket)}
        restsUntil={state === 'waiting' ? restsUntil : ''}
        selected={selected?.kind === 'ticket' && selected.id === id}
        onSelect={selectTicket}
      >
        {agent && renderPal(agent, id, need !== '')}
      </Ticket>
    );
  };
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
          waiting={next.length}
        />
      )}
      <Stage
        steps={steps}
        places={0}
        lit={(step) =>
          listTickets(tickets, step, steps).some((ticket) =>
            findAgentOn(ticket, board)
          )
        }
        renderStep={(step) => (
          <ul>{listTickets(tickets, step, steps).map(renderTicket)}</ul>
        )}
      />
    </section>
  );
};
