import type { LoadedBoard } from './addTickets';
import { findTicketOf } from './findTicketOf';

export const isWaitingForYou = (
  agent: string,
  board: Pick<LoadedBoard, 'asks' | 'tickets'>
): boolean =>
  board.asks.some((ask) => ask.agent === agent) ||
  findTicketOf(agent, board)?.state === 'yours';
