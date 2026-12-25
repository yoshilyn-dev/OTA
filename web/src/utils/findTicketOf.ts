import type { LoadedBoard } from './addTickets';

export type BoardTicket = LoadedBoard['tickets'][number];

export const findTicketOf = (
  agent: string,
  { tickets }: Pick<LoadedBoard, 'tickets'>
): BoardTicket | undefined => {
  const own = tickets.filter((ticket) => ticket.agent === agent);
  return (
    own.find(({ state }) => state === 'working') ??
    own.find(({ state }) => state === 'yours')
  );
};
