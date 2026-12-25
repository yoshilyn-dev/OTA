import type { SavedTicket } from './savedBoard';
import { listSwarm } from './swarm';

import type {
  BoardSchema,
  BoardTicketSchema,
  Mate,
  StepPageSchema,
  StepSchema,
} from '~shared/board';
import { describeReady } from '~shared/describeReady';
import { PAGE_SIZE } from '~shared/pageSize';
import { listBlockers } from '~shared/routes/listBlockers';
import { createHolders } from '~shared/routes/listHolders';
import { DONE } from '~shared/steps';

type Props = {
  tickets: SavedTicket[];
  steps: StepSchema[];
  copies: boolean;
  runs: Map<number, { act: string; tokens: number }>;
};

const isLive = ({ state }: SavedTicket) =>
  state === 'working' || state === 'yours';

/** What needs you or is being worked on never hides behind a first page. */
const compare = (a: SavedTicket, b: SavedTicket) =>
  Number(isLive(b)) - Number(isLive(a)) ||
  b.changedAt - a.changedAt ||
  b.id - a.id;

const toMates = (tickets: SavedTicket[]): Mate[] =>
  tickets
    .toSorted((a, b) => a.id - b.id)
    .map(({ id, title, step, state, next }) => ({
      id,
      title,
      step,
      state,
      next,
    }));

/** The board as the window gets it: a page per step, never all at once. */
export const createPages = ({ tickets, steps, copies, runs }: Props) => {
  const open = tickets.filter(({ step }) => step !== DONE);
  const requests = Map.groupBy(tickets, ({ request }) => request);
  const known = new Set([DONE, ...steps.map(({ id }) => id)]);
  // A ticket whose step is gone stands in the first column.
  const columns = Map.groupBy(tickets, ({ step }) =>
    known.has(step) ? step : steps[0]?.id
  );
  const listHolders = copies ? () => [] : createHolders(open, steps);

  const listRequest = ({ request }: SavedTicket) => requests.get(request) ?? [];
  const listFirst = (ticket: SavedTicket) => [
    ...listBlockers(ticket, listRequest(ticket), steps),
    ...listHolders(ticket),
  ];

  const toSend = (saved: SavedTicket): BoardTicketSchema => {
    const {
      note,
      cut,
      marks,
      sent,
      isBack,
      before,
      hasActed,
      isAllowed,
      isPicking,
      ...ticket
    } = saved;
    const { id, state, swarm, picked } = ticket;
    const run = runs.get(id);
    const request = listRequest(saved);
    const together = toMates(request.filter(({ step }) => step !== DONE));
    return {
      ...ticket,
      checks: ticket.checks.map((check, i) => {
        const passed = marks[i + 1];
        if (passed === undefined) return check;
        return { ...check, state: passed ? 'passed' : 'failed' };
      }),
      act: run?.act ?? '',
      tokens: ticket.tokens + (run?.tokens ?? 0),
      waitsFor: listFirst(saved),
      ready: describeReady(ticket, open),
      // Only before anyone has worked on it.
      canSwarm:
        state === 'waiting' &&
        !ticket.runs.length &&
        swarm === null &&
        request.length === 1,
      together,
      // The picked one of a swarm takes all the others with it.
      discarded:
        picked && swarm !== null
          ? toMates(listSwarm({ tickets: open }, saved))
          : together,
    };
  };

  const list = (
    step: string,
    offset: number,
    limit: number
  ): StepPageSchema => {
    const all = columns.get(step) ?? [];
    const end = offset + limit;
    return {
      step,
      tickets: all.toSorted(compare).slice(offset, end).map(toSend),
      more: all.length > end,
    };
  };

  return {
    list,
    find: (id: number) => {
      const ticket = tickets.find((each) => each.id === id);
      return ticket ? toSend(ticket) : null;
    },
    listSteps: (): BoardSchema['steps'] => {
      const done = columns.get(DONE)?.length ?? 0;
      return [
        ...steps.map(({ id }) => {
          const { tickets, more } = list(id, 0, PAGE_SIZE);
          return { id, count: columns.get(id)?.length ?? 0, more, tickets };
        }),
        { id: DONE, count: done, more: done > 0, tickets: [] },
      ];
    },
    countNext: () =>
      open.filter(
        (ticket) => ticket.state === 'waiting' && !listFirst(ticket).length
      ).length,
  };
};
