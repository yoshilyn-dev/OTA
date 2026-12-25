import type { LoadedBoard } from './addTickets';
import type { Selected } from './filterSaid';
import { findTicketOf } from './findTicketOf';
import { isWaitingForYou } from './isWaitingForYou';
import { listCrew } from './listCrew';

import type { FlowSchema } from '~shared/board';

/** A plain chat, without an agent. No agent can be called this. */
export const CLAUDE = '';

export const findReceiver = (
  selected: Selected,
  board: Pick<LoadedBoard, 'asks' | 'tickets'>,
  flow: Pick<FlowSchema, 'routes' | 'steps'>
): string => {
  const crew = listCrew(flow);
  if (selected?.kind === 'agent') return selected.name;
  if (selected) {
    const agent = board.tickets.find(({ id }) => id === selected.id)?.agent;
    if (agent && findTicketOf(agent, board)?.id === selected.id) return agent;
  }
  return (
    crew.find((agent) => isWaitingForYou(agent, board)) ?? crew[0] ?? CLAUDE
  );
};
