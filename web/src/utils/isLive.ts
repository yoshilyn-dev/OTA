import type { BoardTicket } from './findTicketOf';

/** An agent works on it, or it waits for you. */
export const isLive = ({ state }: Pick<BoardTicket, 'state'>): boolean =>
  state === 'working' || state === 'yours';
