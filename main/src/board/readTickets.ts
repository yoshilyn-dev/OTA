import type { createBoards } from './createBoards';

import type { BoardTicketSchema } from '~shared/board';

type Boards = Pick<ReturnType<typeof createBoards>, 'read' | 'listTickets'>;

/** For tests: every ticket, read page by page, in the order of their numbers. */
export const readTickets = async (
  boards: Boards,
  project: string
): Promise<BoardTicketSchema[]> => {
  const { steps } = await boards.read(project);
  const all: BoardTicketSchema[] = [];
  for (const { id: step, ...first } of steps) {
    let { tickets, more } = first;
    let offset = tickets.length;
    all.push(...tickets);
    while (more) {
      const page = { project, step, offset, limit: 50 };
      ({ tickets, more } = await boards.listTickets(page));
      offset += tickets.length;
      all.push(...tickets);
    }
  }
  return all.toSorted((a, b) => a.id - b.id);
};
