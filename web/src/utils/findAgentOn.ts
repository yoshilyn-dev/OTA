import { type BoardTicket, findTicketOf } from './findTicketOf';

import type { BoardSchema } from '~shared/board';

/** Who stands on this card. One agent can work on more than one. */
export const findAgentOn = (
  { id, agent, state }: Pick<BoardTicket, 'id' | 'agent' | 'state'>,
  board: Pick<BoardSchema, 'tickets'>
): string | null => {
  if (!agent || state === 'working') return agent;
  return findTicketOf(agent, board)?.id === id ? agent : null;
};
