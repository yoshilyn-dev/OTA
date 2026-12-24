import type { BoardSchema } from '~shared/board';

export type BoardTicket = BoardSchema['tickets'][number];

export const findTicketOf = (
  agent: string,
  { tickets }: Pick<BoardSchema, 'tickets'>
): BoardTicket | undefined => {
  const own = tickets.filter((ticket) => ticket.agent === agent);
  return (
    own.find(({ state }) => state === 'working') ??
    own.find(({ state }) => state === 'yours')
  );
};
