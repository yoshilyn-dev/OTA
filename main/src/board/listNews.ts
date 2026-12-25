import { listNumbers } from './listNumbers';

import type { BoardSchema, TicketSchema } from '~shared/board';
import { isResting } from '~shared/isResting';
import { nameAgent } from '~shared/nameAgent';
import { DONE } from '~shared/steps';

type Ticket = Pick<
  TicketSchema,
  | 'id'
  | 'request'
  | 'title'
  | 'step'
  | 'state'
  | 'need'
  | 'problem'
  | 'runCount'
>;
/** The whole board, not only the page of it that the window gets. */
export type WholeBoard = Pick<BoardSchema, 'asks' | 'paused' | 'limit'> & {
  tickets: Ticket[];
};
type News = { ticket: number; title: string; body: string };

/** Windows refuses a notification that is too long. */
const LONGEST = 200;

const cut = (text: string) =>
  text.length > LONGEST ? `${text.slice(0, LONGEST).trim()}…` : text;

const describeAsk = ({ agent, ask }: BoardSchema['asks'][number]) => {
  const who = nameAgent(agent);
  if (ask.kind === 'plan') return `${who} has a plan for you.`;
  return ask.kind === 'question'
    ? `${who} asks: ${ask.questions[0]?.question ?? ''}`
    : `${who} asks for permission: ${ask.title}`;
};

const describeNeed = ({ need, problem }: Ticket) => {
  if (need === 'go') return 'It waits for your yes.';
  if (need === 'merge') return 'It is ready to merge.';
  return need === 'rounds' ? `The review did not pass. ${problem}` : problem;
};

/** It was being worked on, and now only the limit of your plan holds it up. */
const isHeldUp = ({ paused, limit }: WholeBoard, { state, runCount }: Ticket) =>
  state === 'waiting' && runCount > 0 && !paused && isResting(limit);

const groupRequests = (tickets: Ticket[]) => [
  ...Map.groupBy(tickets, ({ request }) => request).values(),
];

const name = (tickets: Ticket[]) =>
  `Ticket${tickets.length > 1 ? 's' : ''} ${listNumbers(tickets.map(({ id }) => id))}`;

/** What you want to hear about when you are not looking at the board. */
export const listNews = (
  before: WholeBoard | null,
  now: WholeBoard
): News[] => {
  if (!before) return [];
  const known = new Map(before.tickets.map((ticket) => [ticket.id, ticket]));
  const tell = (tickets: Ticket[], what: string, detail: string): News => ({
    ticket: tickets[0]?.id ?? 0,
    title: `${name(tickets)} ${what}`,
    body: cut([...tickets.map(({ title }) => title), detail].join('\n').trim()),
  });

  const asks = now.asks
    .filter(({ ask }) => !before.asks.some((old) => old.ask.id === ask.id))
    .flatMap((asked) => {
      const ticket = now.tickets.find(({ id }) => id === asked.ticket);
      return ticket ? [tell([ticket], 'needs you', describeAsk(asked))] : [];
    });
  const yours = now.tickets
    .filter(({ id, state, need }) => {
      const was = known.get(id);
      return state === 'yours' && (was?.state !== state || was.need !== need);
    })
    .map((ticket) =>
      tell(
        [ticket],
        ticket.need === 'limit' ? 'stopped at a limit' : 'needs you',
        describeNeed(ticket)
      )
    );
  const done = now.tickets.filter(({ id, step }) => {
    const was = known.get(id);
    return step === DONE && was && was.step !== DONE;
  });
  const heldUp = now.tickets.filter((ticket) => {
    const was = known.get(ticket.id);
    return isHeldUp(now, ticket) && !(was && isHeldUp(before, was));
  });
  return [
    ...asks,
    ...yours,
    ...groupRequests(done).map((all) =>
      tell(all, all.length > 1 ? 'are done' : 'is done', '')
    ),
    ...groupRequests(heldUp).map((all) =>
      tell(
        all,
        'stopped at a limit',
        'Work goes on by itself once your Claude limit starts over.'
      )
    ),
  ];
};
