import type { BoardTicket } from './findTicketOf';

import type { BoardSchema } from '~shared/board';

export const describeNeed = (
  { id, state, need }: Pick<BoardTicket, 'id' | 'state' | 'need'>,
  asks: BoardSchema['asks']
): string => {
  if (asks.some(({ ticket }) => ticket === id)) return 'Needs your answer';
  if (state !== 'yours') return '';
  if (need === 'merge') return 'Ready to merge';
  return need === 'stuck' ? 'Got stuck' : 'Needs your answer';
};
