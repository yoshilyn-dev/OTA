import type { LoadedBoard } from './addTickets';
import type { Selected } from './filterSaid';
import { CLAUDE } from './findReceiver';
import { findTicketOf } from './findTicketOf';
import { isWaitingForYou } from './isWaitingForYou';
import { listCrew } from './listCrew';

import type { FlowSchema } from '~shared/board';

export type BoardRequest =
  { kind: 'ticket' } | { kind: 'message'; ticket: number } | { kind: 'chat' };

export const chooseRequest = (
  to: string,
  selected: Selected,
  board: Pick<LoadedBoard, 'asks' | 'tickets'>,
  flow: Pick<FlowSchema, 'routes' | 'steps'>
): BoardRequest => {
  if (to === CLAUDE) return { kind: 'chat' };
  const asked = board.asks.find(({ agent }) => agent === to)?.ticket;
  const ticket = asked ?? findTicketOf(to, board)?.id;
  const isMeant = selected?.kind === 'ticket' && selected.id === ticket;
  const takesRequests = listCrew(flow)[0] === to;
  if (takesRequests && !isMeant && !isWaitingForYou(to, board)) {
    return { kind: 'ticket' };
  }
  return ticket === undefined ? { kind: 'chat' } : { kind: 'message', ticket };
};
