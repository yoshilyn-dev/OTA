import { type KeyboardEvent, useRef } from 'react';

import { Pal } from '../Pal/Pal';
import { Stage } from '../Stage/Stage';

import { NoTeam } from './components/NoTeam/NoTeam';
import { Ticket } from './components/Ticket/Ticket';
import { useCheer } from './hooks/useCheer';
import { useMail } from './hooks/useMail';
import { useNow } from './hooks/useNow';

import { Problem } from '~/components/Problem/Problem';
import { useBoardQuery } from '~/hooks/queries/boardQueries';
import { useSetupQuery } from '~/hooks/queries/setupQueries';
import { chooseAgentPose } from '~/utils/chooseAgentPose';
import { chooseMascot } from '~/utils/chooseMascot';
import { describeNeed } from '~/utils/describeNeed';
import { describeRest } from '~/utils/describeRest';
import type { Selected } from '~/utils/filterSaid';
import { type BoardTicket, findTicketOf } from '~/utils/findTicketOf';
import { listCrew } from '~/utils/listCrew';
import { listTickets } from '~/utils/listTickets';
import type { SaidSchema, StepSchema } from '~shared/board';

const NO_TICKETS: BoardTicket[] = [];
const NOTHING_SAID: SaidSchema[] = [];
const LOOK_EVERY = 15_000;
const DOING = {
  ask: 'waiting for you',
  work: 'working',
  idle: 'free',
  sleep: 'free',
};
const UNBUILT: StepSchema[] = ['spec', 'todo', 'doing'];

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
  const now = useNow(LOOK_EVERY);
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
  if (!flow.places.length) {
    return (
      <section className='board-page' aria-label='Board'>
        <NoTeam project={project} onSetup={onSetup} />
      </section>
    );
  }

  const working = tickets.flatMap(({ agent }) =>
    agent && findTicketOf(agent, board) ? [agent] : []
  );
  const crew = [...new Set([...listCrew(flow), ...working])];
  const rest = describeRest(board);
  const selectTicket = (id: number) =>
    onSelect(
      selected?.kind === 'ticket' && selected.id === id
        ? null
        : { kind: 'ticket', id }
    );

  const renderPal = (agent: string) => {
    const pose = chooseAgentPose(agent, board, now);
    const on = findTicketOf(agent, board);
    const isSelected = selected?.kind === 'agent' && selected.name === agent;
    return (
      <Pal
        key={agent}
        agent={agent}
        mascot={chooseMascot(agent, flow)}
        pose={cheering ? 'cheer' : pose}
        selected={isSelected}
        about={on ? `${DOING[pose]}, ticket ${on.id}` : DOING[pose]}
        onClick={() =>
          onSelect(isSelected ? null : { kind: 'agent', name: agent })
        }
      />
    );
  };
  const renderTicket = (ticket: BoardTicket) => {
    const { id, agent, state, after } = ticket;
    const isHere = agent && findTicketOf(agent, board)?.id === id;
    return (
      <Ticket
        key={id}
        ticket={ticket}
        need={describeNeed(ticket, board.asks)}
        waitsFor={
          state === 'waiting'
            ? after.filter((other) =>
                tickets.some(
                  (one) => one.id === other && UNBUILT.includes(one.step)
                )
              )
            : []
        }
        selected={selected?.kind === 'ticket' && selected.id === id}
        onSelect={selectTicket}
      >
        {isHere && renderPal(agent)}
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
      {rest && (
        <p className='rest' role='status'>
          {rest}
        </p>
      )}
      <Stage
        places={crew.length}
        lit={(step) =>
          tickets.some(
            (ticket) =>
              ticket.step === step &&
              ticket.agent &&
              findTicketOf(ticket.agent, board)?.id === ticket.id
          )
        }
        renderStep={(step) => (
          <ul>{listTickets(tickets, step).map(renderTicket)}</ul>
        )}
      >
        {crew.map((agent) => (
          <div key={agent} className='slot'>
            {!findTicketOf(agent, board) && renderPal(agent)}
          </div>
        ))}
      </Stage>
    </section>
  );
};
