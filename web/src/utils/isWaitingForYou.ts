import { findTicketOf } from './findTicketOf';

import type { BoardSchema } from '~shared/board';

export const isWaitingForYou = (
  agent: string,
  board: Pick<BoardSchema, 'asks' | 'tickets'>
): boolean =>
  board.asks.some((ask) => ask.agent === agent) ||
  findTicketOf(agent, board)?.state === 'yours';
