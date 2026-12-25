import type { createCopies } from '../copies/createCopies';

import { change, isEntry, newTicket } from './flow';
import { listNumbers } from './listNumbers';
import { findRoute, type Rules } from './listWays';
import type { Picked, Result } from './results';
import type { SavedBoard, SavedTicket } from './savedBoard';

import type {
  BlockSchema,
  KindSchema,
  RouteSchema,
  SaidSchema,
} from '~shared/board';
import type { RequestPayload } from '~shared/contract';
import { nameAgent } from '~shared/nameAgent';
import { findKind } from '~shared/routes/findKind';
import { listProblems } from '~shared/routes/listProblems';
import { listUsable } from '~shared/routes/listUsable';
import { readBlockId } from '~shared/routes/readBlockId';
import { toBlockId } from '~shared/routes/toBlockId';
import { DONE } from '~shared/steps';

type Work = Pick<SavedBoard, 'tickets' | 'nextId' | 'requests'>;
type Words = Pick<SaidSchema, 'from' | 'to' | 'ticket' | 'text'>;
type Order = Omit<RequestPayload<'startSwarm'>, 'project' | 'agents'>;
type Copies = Pick<ReturnType<typeof createCopies>, 'open' | 'listChanges'>;

const NOBODY =
  'Nobody on its route can choose the best one. Put somebody on a review step in Setup, then try again.';

/** In the order of the columns. */
const listBlocks = (
  { steps }: Rules,
  { blocks }: RouteSchema,
  kind: KindSchema
): BlockSchema[] =>
  steps
    .filter(({ id }) => findKind(steps, id) === kind)
    .flatMap(({ id }) => blocks.filter(({ step }) => step === id));

const findPicker = (flow: Rules, { route: id }: SavedTicket) => {
  const route = findRoute(flow, id);
  return route && listBlocks(flow, route, 'check')[0];
};

const findNew = ({ tickets }: Work, id: number) => {
  const ticket = tickets.find((each) => each.id === id);
  const isAlone = !tickets.some(
    (each) => each.id !== id && each.request === ticket?.request
  );
  const isNew = ticket?.state === 'waiting' && !ticket.runs.length;
  if (ticket && isNew && isAlone && ticket.swarm === null) return ticket;
  throw new Error('Only a ticket that nobody has started can become a swarm.');
};

/** Checks everything first. What it gives back puts the tickets on the board. */
export const planSwarm = (
  flow: Rules,
  work: Work,
  { ticket, text, ...asked }: Order
) => {
  const from = ticket === undefined ? null : findNew(work, ticket);
  const { route: wanted, agent: who, model, effort } = from ?? asked;
  const wish = from?.wish ?? text ?? '';
  const isFit = (route: RouteSchema) =>
    listBlocks(flow, route, 'build').length > 0 &&
    listBlocks(flow, route, 'check').length > 0;
  const named = flow.routes.find(({ id }) => id === wanted);
  if (wanted && !named) throw new Error('That route is not in Setup any more.');
  const problem = named && listProblems(named, flow.steps)[0];
  if (problem) throw new Error(`${problem} Finish the route in Setup first.`);
  const route = named ?? listUsable(flow).find(isFit);
  if (!route || !isFit(route)) {
    const why =
      'A swarm needs a route with somebody who builds and somebody who reviews.';
    throw new Error(why);
  }
  if (named && who && !named.blocks.some(({ agent }) => agent === who)) {
    throw new Error(`${nameAgent(who)} is not on this route any more.`);
  }
  // Whoever writes the spec can start a ticket, but not a swarm.
  const builders = listBlocks(flow, route, 'build');
  const builder = builders.find(({ agent }) => agent === who) ?? builders[0];
  const part = {
    route: route.id,
    step: builder?.step ?? '',
    agent: builder?.agent ?? null,
    model: model ?? null,
    effort: effort ?? null,
    // What you said to a waiting ticket is only in its note so far.
    brief: [wish, from?.note].filter(Boolean).join('\n\n'),
  };
  return (before: Work, ids: number[]): { work: Work; said: Words[] } => ({
    work: {
      ...before,
      tickets: [
        ...before.tickets.filter(({ id }) => id !== from?.id),
        ...ids.map((id) =>
          newTicket(id, wish, { ...part, swarm: ids[0] ?? id })
        ),
      ],
      // The wish is the whole spec, so no agent gets to read it twice.
      requests: {
        ...before.requests,
        ...Object.fromEntries(
          ids.map((id) => [id, { spec: wish, commit: '' }])
        ),
      },
    },
    said: ids.map((id) => ({
      from: 'you',
      to: part.agent,
      ticket: id,
      text: wish,
    })),
  });
};

/** Everybody in its swarm that is not done, with itself. */
export const listSwarm = (
  { tickets }: Pick<Work, 'tickets'>,
  { id, swarm }: Pick<SavedTicket, 'id' | 'swarm'>
): SavedTicket[] =>
  tickets.filter(
    (each) =>
      each.step !== DONE &&
      (swarm === null ? each.id === id : each.swarm === swarm)
  );

const isBuilt = ({ isPicking, state }: SavedTicket) =>
  isPicking || state === 'ready';

/** Something it looks at has changed, so it has to look again. */
export const isOutdated = (work: Pick<Work, 'tickets'>, id: number): boolean =>
  work.tickets.some(
    (ticket) =>
      ticket.id === id &&
      ticket.isPicking &&
      !listSwarm(work, ticket).every(isBuilt)
  );

const stepBack = (ticket: SavedTicket): SavedTicket => ({
  ...ticket,
  ...readBlockId(ticket.home ?? ticket.step),
  state: 'ready',
  need: null,
  next: null,
  problem: '',
  isPicking: false,
  at: Date.now(),
});

/** Once all are built, the first one goes to whoever picks. */
export const callPicks = (
  flow: Rules,
  work: Work,
  isHeld: (request: number) => boolean
): Work => {
  const open = work.tickets.filter(
    ({ swarm, step }) => swarm !== null && step !== DONE
  );
  const swarms = Map.groupBy(open, ({ swarm }) => swarm);
  const changed = [...swarms.values()].flatMap((all): SavedTicket[] => {
    const first = all.find(({ isPicking }) => isPicking) ?? all[0];
    if (!first || all.some(({ picked }) => picked)) return [];
    if (first.isPicking && first.state !== 'waiting') return [];
    if (!all.every((each) => isBuilt(each) && !isHeld(each.request))) {
      return first.isPicking ? [stepBack(first)] : [];
    }
    const next = { ...first, next: null, isPicking: true };
    const picker = findPicker(flow, first);
    if (!picker) {
      return [{ ...next, state: 'yours', need: 'stuck', problem: NOBODY }];
    }
    const { step, agent } = picker;
    const isThere = first.step === step && first.agent === agent;
    if (first.isPicking && isThere) return [];
    return [{ ...next, step, agent, state: 'waiting', at: Date.now() }];
  });
  return changed.length ? change(work, ...changed) : work;
};

type Taken = {
  work: Work;
  said: Words[];
  /** Who gets what you said too late to be read. */
  heir: number;
};

/** What the agents of a swarm hand over does not follow the wires. */
export const takeSwarmResult = (
  flow: Rules,
  before: Work,
  known: SavedTicket,
  result: Extract<Result, { job: 'build' }> | Picked
): Taken => {
  const { id, agent } = known;
  const from = agent ?? '';
  const ticket = { ...known, note: '', problem: '', cut: null };
  const { message } = result.value;
  const end = (next: SavedTicket, to: string, text: string): Taken => ({
    work: change(before, next),
    said: [{ from, to, ticket: id, text }],
    heir: id,
  });
  const stop = (problem: string) =>
    end({ ...ticket, state: 'yours', need: 'stuck', problem }, 'you', problem);

  if (result.job === 'build') {
    if (!result.value.done) return stop(message);
    const next: SavedTicket = {
      ...ticket,
      state: 'ready',
      home: toBlockId({ step: ticket.step, agent: from }),
      // Whoever picks reads all of these together.
      note: `${nameAgent(from)} says about ${id}: ${message}`,
    };
    return end(next, findPicker(flow, ticket)?.agent ?? 'you', message);
  }

  const all = listSwarm(before, ticket);
  const back = change(before, stepBack(ticket));
  if (!all.every(isBuilt)) return { work: back, said: [], heir: id };
  const chosen = all.find((each) => each.id === result.value.ticket);
  if (!chosen) {
    const numbers = listNumbers(all.map((each) => each.id));
    return stop(
      `It chose ${result.value.ticket}, but these are in the swarm: ${numbers}.`
    );
  }
  const winner: SavedTicket = {
    ...chosen,
    step: ticket.step,
    agent: from,
    state: 'yours',
    need: 'merge',
    next: DONE,
    picked: true,
    isPicking: false,
    problem: '',
    note: '',
    cut: null,
    at: Date.now(),
  };
  return {
    work: change(back, winner),
    said: [{ from, to: 'you', ticket: chosen.id, text: message }],
    heir: chosen.id,
  };
};

/** The app decides this, not the kind of the step it is on. */
export const findSwarmJob = (ticket: SavedTicket): 'build' | 'pick' | null => {
  if (!isEntry(ticket)) return null;
  return ticket.isPicking ? 'pick' : 'build';
};

export const readBuilds = (
  copies: Copies,
  { project, tickets }: Pick<SavedBoard, 'project' | 'tickets'>,
  ticket: SavedTicket,
  bring: string[]
) =>
  Promise.all(
    listSwarm({ tickets }, ticket).map(async (build) => {
      const { copy } = await copies.open(project, build.request, bring);
      const changes = await copies.listChanges(project, build.request);
      return { ticket: build, folder: copy, changes };
    })
  );
