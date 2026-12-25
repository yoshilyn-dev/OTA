import {
  findRoute,
  listFrom,
  listWays,
  type Rules,
  type Way,
} from './listWays';
import type { Result } from './results';
import type { SavedBoard, SavedTicket } from './savedBoard';

import type { SaidSchema, TicketSchema } from '~shared/board';
import type { RequestPayload } from '~shared/contract';
import { nameAgent } from '~shared/nameAgent';
import { findKind } from '~shared/routes/findKind';
import { isInFolder, listBlockers } from '~shared/routes/listBlockers';
import { listHolders } from '~shared/routes/listHolders';
import { listProblems } from '~shared/routes/listProblems';
import { listUsable } from '~shared/routes/listUsable';
import { readBlockId } from '~shared/routes/readBlockId';
import { toBlockId } from '~shared/routes/toBlockId';
import { DONE, START } from '~shared/steps';

export const OUT_OF_TOKENS = 'It used all the tokens you allow for one ticket.';

type Work = Pick<SavedBoard, 'tickets' | 'nextId' | 'requests'>;
type Words = Pick<SaidSchema, 'from' | 'to' | 'ticket' | 'text'>;
type Moved = { work: Work; said: Words[] };
type Running = { ticket: number; agent: string };

const listAt = (flow: Rules, ticket: Pick<TicketSchema, 'route' | 'step'>) =>
  (findRoute(flow, ticket.route)?.blocks ?? [])
    .filter(({ step }) => step === ticket.step)
    .map(({ agent }) => agent);

/** Whoever has it, or the first who could take it. */
export const findOwner = (
  flow: Rules,
  ticket: Pick<TicketSchema, 'route' | 'step' | 'agent'>
): string | null => ticket.agent ?? listAt(flow, ticket)[0] ?? null;

const get = ({ tickets }: Work, id: number) => {
  const ticket = tickets.find((each) => each.id === id);
  if (ticket) return ticket;
  throw new Error('This ticket is no longer on the board.');
};

export const change = (work: Work, ...changed: SavedTicket[]): Work => ({
  ...work,
  tickets: work.tickets.map(
    (ticket) => changed.find(({ id }) => id === ticket.id) ?? ticket
  ),
});

/** One of a swarm, unless it was picked: it only builds, and then waits. */
export const isEntry = ({
  swarm,
  picked,
}: Pick<TicketSchema, 'swarm' | 'picked'>) => swarm !== null && !picked;

export const addNote = ({ note }: SavedTicket, text: string) =>
  [note, text].filter(Boolean).join('\n\n');

export const dropNote = (note: string, said: string) => {
  const at = said ? note.indexOf(said) : -1;
  if (at < 0) return note;
  const before = note.slice(0, at).trimEnd();
  const after = note.slice(at + said.length).trimStart();
  return [before, after].filter(Boolean).join('\n\n');
};

const goTo = (
  ticket: SavedTicket,
  to: string,
  isAllowed = false
): SavedTicket => {
  const calm = { need: null, problem: '', isPicking: false };
  const free = { ...ticket, ...calm, isAllowed };
  if (to === DONE) return { ...free, state: 'ready', next: DONE };
  const { step, agent } = readBlockId(to);
  return {
    ...free,
    step,
    agent,
    state: 'waiting',
    next: null,
    at: ticket.step === step ? ticket.at : Date.now(),
  };
};

const isCommit = ({ steps }: Rules, to: string) =>
  findKind(steps, readBlockId(to).step) === 'commit';

const leave = (
  flow: Rules,
  ticket: SavedTicket,
  { route, to, ask }: Way
): SavedTicket =>
  ask
    ? { ...ticket, route, state: 'yours', need: 'go', next: to }
    : goTo({ ...ticket, route }, to, isCommit(flow, to));

/** You looked at it, so what counted up to a stop starts over. */
const allow = (ticket: SavedTicket): SavedTicket => ({
  ...ticket,
  runsFrom: ticket.runCount,
  tokensFrom: ticket.tokens,
  isBack: false,
  checks: ticket.checks.map((check) =>
    check.state === 'failed' ? { ...check, state: 'open' as const } : check
  ),
});

const isOver = ({ state, need, next }: SavedTicket) =>
  next === DONE && (state === 'ready' || need === 'merge');

const settle = (work: Work, request: number, copies: boolean): Work => {
  const all = work.tickets.filter(
    (ticket) => ticket.request === request && ticket.step !== DONE
  );
  const first = all.find(isOver);
  if (!first) return work;
  if (!all.every(isOver)) {
    const back = all
      .filter(({ need }) => need === 'merge')
      .map((ticket) => ({ ...ticket, state: 'ready', need: null }) as const);
    return change(work, ...back);
  }
  if (!copies) return finish(work, request);
  return change(work, { ...first, state: 'yours', need: 'merge' });
};

export const finish = (work: Work, request: number): Work => ({
  ...work,
  tickets: work.tickets.map((ticket) =>
    ticket.request === request && ticket.step !== DONE
      ? {
          ...ticket,
          step: DONE,
          state: 'done',
          need: null,
          problem: '',
          at: Date.now(),
        }
      : ticket
  ),
});

/** One that nobody has worked on yet. */
export const newTicket = (
  id: number,
  wish: string,
  part: Partial<SavedTicket> & Pick<SavedTicket, 'route' | 'step'>
): SavedTicket => {
  const line = wish.replace(/\s+/g, ' ').trim();
  const now = Date.now();
  return {
    id,
    request: id,
    swarm: null,
    picked: false,
    title: line.length > 60 ? `${line.slice(0, 59).trim()}…` : line,
    state: 'waiting',
    need: null,
    next: null,
    home: null,
    problem: '',
    agent: null,
    model: null,
    effort: null,
    wish,
    brief: '',
    checks: [],
    rounds: 0,
    runCount: 0,
    runsFrom: 0,
    tokens: 0,
    tokensFrom: 0,
    after: [],
    files: [],
    runs: [],
    at: now,
    changedAt: now,
    note: '',
    cut: null,
    marks: {},
    sent: {},
    isBack: false,
    before: '',
    hasActed: false,
    isAllowed: false,
    isPicking: false,
    ...part,
  };
};

type Choice = Omit<RequestPayload<'createTicket'>, 'project' | 'text'>;

export const addRequest = (
  flow: Rules,
  work: Work,
  wish: string,
  { route: wanted, agent: who, model, effort }: Choice = {}
): Work => {
  const usable = listUsable(flow);
  const asked = flow.routes.find(({ id }) => id === wanted);
  if (wanted && !asked) throw new Error('That route is not in Setup any more.');
  const route = asked ?? usable[0] ?? flow.routes[0];
  const problem = route
    ? listProblems(route, flow.steps)[0]
    : 'There is no route for tickets yet.';
  if (!route || problem) {
    throw new Error(`${problem} Finish the route in Setup first.`);
  }
  const starts = listFrom(flow, route, START);
  const { step, agent } = readBlockId(starts[0]?.to ?? '');
  const canStart = (name: string) =>
    route.wires.some(
      ({ from, to }) =>
        from === START && to === toBlockId({ step, agent: name })
    );
  if (who && !canStart(who)) {
    throw new Error(`${nameAgent(who)} does not start on this route any more.`);
  }
  const isOpen =
    !wanted &&
    usable.length > 1 &&
    starts.length === 1 &&
    findKind(flow.steps, step) === 'spec';
  const id = work.nextId;
  const ticket = newTicket(id, wish, {
    route: isOpen ? '' : route.id,
    step,
    agent: who ?? (starts.length > 1 ? null : agent),
    model: model ?? null,
    effort: effort ?? null,
    // Who starts is on your screen while you write, unless an agent picks.
    isAllowed: !isOpen && isCommit(flow, starts[0]?.to ?? ''),
  });
  return { ...work, nextId: id + 1, tickets: [...work.tickets, ticket] };
};

type Judged = Extract<Result, { job: 'check' }>['value'];

const sendBackFrom = (
  flow: Rules,
  ticket: SavedTicket,
  { checks, message }: Judged
): SavedTicket => {
  const at = toBlockId({ step: ticket.step, agent: ticket.agent ?? '' });
  const wires =
    findRoute(flow, ticket.route)?.wires.filter(
      ({ from, when }) => from === at && when === 'failed'
    ) ?? [];
  const wire = wires.find(({ to }) => to === ticket.home) ?? wires[0];
  const judged: SavedTicket = {
    ...ticket,
    checks: ticket.checks.map(({ text }, i) => ({
      text,
      state: checks[i] ? 'passed' : 'failed',
    })),
  };
  const yours = { ...judged, state: 'yours', problem: message } as const;
  const next = wire?.to ?? ticket.home;
  const name = `${at} > ${wire?.to}`;
  const count = ticket.sent[name] ?? 0;
  if (!wire || count >= wire.most) return { ...yours, need: 'rounds', next };

  const note = `${nameAgent(ticket.agent ?? '')} sent it back: ${message}`;
  const sent = { ...ticket.sent, [name]: count + 1 };
  const back = { note, sent, rounds: ticket.rounds + 1, isBack: true };
  const again = ticket.checks.find(
    ({ state }, i) => state === 'failed' && checks[i] === false
  );
  if (!again) return goTo({ ...judged, ...back }, wire.to);
  const problem = `“${again.text}” failed twice in a row. ${message}`;
  return { ...yours, ...back, need: 'limit', problem, next };
};

const toOpen = (checks: string[]) =>
  checks.map((text) => ({ text, state: 'open' as const }));

export const takeResult = (
  flow: Rules,
  before: Work,
  id: number,
  result: Result,
  copies: boolean,
  isUnchanged = false
): Moved => {
  const known = get(before, id);
  const isCommitted = result.job === 'commit' && result.value.done;
  const ticket: SavedTicket = {
    ...known,
    note: '',
    problem: '',
    cut: null,
    marks: {},
    // One yes is for one commit.
    isAllowed: known.isAllowed && !isCommitted,
  };
  const { request } = ticket;
  const from = ticket.agent ?? '';
  const ways = listWays(flow, ticket);
  const choose = (key?: string) =>
    ways.find((way) => way.key === key) ?? ways[0];
  const say = (to: string | null, text: string, about = id): Words => ({
    from,
    to,
    ticket: about,
    text,
  });
  const nameNext = (moved: SavedTicket) =>
    moved.state === 'waiting' ? (findOwner(flow, moved) ?? 'you') : 'you';
  const end = (
    next: SavedTicket,
    said: Words[],
    more: Partial<Work> = {}
  ): Moved => ({
    work: settle(change({ ...before, ...more }, next), request, copies),
    said,
  });
  const stop = (need: 'stuck' | 'limit', problem: string, next?: string) => ({
    ...ticket,
    state: 'yours' as const,
    need,
    problem,
    next: next ?? null,
  });

  if (result.job === 'check' && !result.value.passed) {
    const next = sendBackFrom(flow, ticket, result.value);
    return end(next, [say(nameNext(next), result.value.message)]);
  }
  const first = choose();
  if (!first) {
    const problem = 'No wire leads on from here any more. Draw one in Setup.';
    const stopped = stop('stuck', problem);
    const said = [say('you', problem)];
    if (result.job !== 'spec') return end(stopped, said);
    const { title, spec, checks } = result.value;
    const requests = { ...before.requests, [request]: { spec, commit: '' } };
    const kept = { ...stopped, title, brief: spec, checks: toOpen(checks) };
    return end(kept, said, { requests });
  }

  if (result.job === 'spec') {
    const { title, spec, checks, message, next: key } = result.value;
    const next = leave(
      flow,
      { ...ticket, title, brief: spec, checks: toOpen(checks) },
      choose(key) ?? first
    );
    const requests = { ...before.requests, [request]: { spec, commit: '' } };
    return end(next, [say(nameNext(next), message)], { requests });
  }

  if (result.job === 'split') {
    const { tickets: parts, commit } = result.value;
    const ids = parts.map((_, i) => (i ? before.nextId + i - 1 : id));
    const chosen = parts.map((part) => choose(part.next) ?? first);
    const asks = chosen.some(({ ask }) => ask);
    const made = parts.map((part, i): SavedTicket => {
      const texts = part.checks.length ? toOpen(part.checks) : ticket.checks;
      const way = chosen[i] ?? first;
      const next = leave(
        flow,
        {
          ...ticket,
          id: ids[i] ?? id,
          title: part.title,
          brief: part.brief,
          checks: texts,
          // Only earlier ones, so tickets never wait for each other.
          after: part.after.flatMap((place) =>
            place >= 1 && place <= i ? [ids[place - 1] ?? id] : []
          ),
          files: part.files,
          ...(i && { runs: [] }),
        },
        { ...way, ask: asks }
      );
      return asks && i ? { ...next, state: 'ready', need: null } : next;
    });
    const kept = before.tickets.filter(
      (each) => each.request !== request || each.step === DONE
    );
    const spec = before.requests[request]?.spec ?? '';
    const numbers = ids.join(', ').replace(/, (\d+)$/, ' and $1');
    const split = `${nameAgent(from)} split ${id} into ${numbers}.`;
    return {
      work: settle(
        {
          tickets: [...kept, ...made],
          nextId: before.nextId + parts.length - 1,
          requests: { ...before.requests, [request]: { spec, commit } },
        },
        request,
        copies
      ),
      said: [
        ...(parts.length > 1 ? [say(null, split)] : []),
        ...parts.map(({ message }, i) => {
          const part = made[i];
          return say(part ? nameNext(part) : 'you', message, part?.id);
        }),
      ],
    };
  }

  const { message, next: key } = result.value;
  if (result.job === 'check') {
    const checks = ticket.checks.map(({ text }, i) => ({
      text,
      state:
        (result.value.checks[i] ?? true)
          ? ('passed' as const)
          : ('failed' as const),
    }));
    const next = leave(flow, { ...ticket, checks }, choose(key) ?? first);
    const builder = ticket.home && readBlockId(ticket.home).agent;
    return end(next, [say(builder ?? nameNext(next), message)]);
  }

  if (!result.value.done) {
    return end(stop('stuck', message), [say('you', message)]);
  }
  const isBuild = result.job === 'build';
  const home = isBuild ? toBlockId({ step: ticket.step, agent: from }) : null;
  const note = `${nameAgent(from)} says: ${message}`;
  const done = {
    ...ticket,
    note,
    home: home ?? ticket.home,
    isBack: isBuild ? false : ticket.isBack,
  };
  const way = choose(key) ?? first;
  if (isBuild && ticket.isBack && isUnchanged) {
    const problem = `Nothing changed since it was sent back. ${note}`;
    const next = { ...stop('limit', problem, way.to), note, home: done.home };
    return end(next, [say('you', message)]);
  }
  const next = leave(flow, done, way);
  const requests =
    result.job === 'commit'
      ? {
          ...before.requests,
          [request]: {
            spec: before.requests[request]?.spec ?? '',
            commit: result.value.commit,
          },
        }
      : before.requests;
  return end(next, [say(nameNext(next), message)], { requests });
};

export const pass = (
  flow: Rules,
  work: Work,
  id: number,
  copies: boolean
): Work => {
  const ticket = get(work, id);
  const { request, need, step } = ticket;
  const [way] = listWays(flow, ticket);
  if (need === 'rounds') {
    const free = { ...allow(ticket), need: null, problem: '' };
    const moved = way ? leave(flow, free, way) : goTo(free, DONE);
    return settle(change(work, moved), request, copies);
  }
  if (need !== 'go') throw new Error('This ticket does not wait for a yes.');
  // The other parts of a split wait for the same yes.
  const parts = work.tickets.filter(
    (each) =>
      each.request === request &&
      each.step === step &&
      each.state === 'ready' &&
      each.next !== DONE
  );
  const moved = [ticket, ...parts].map((each) =>
    goTo(
      each,
      each.next ?? way?.to ?? DONE,
      each.next !== null && isCommit(flow, each.next)
    )
  );
  return settle(change(work, ...moved), request, copies);
};

export const retry = (work: Work, id: number, copies: boolean): Work => {
  const ticket = get(work, id);
  const { need, home, request } = ticket;
  const next = ticket.next ?? (need === 'rounds' ? home : null);
  const free = { ...allow(ticket), need: null, problem: '' };
  if (need === 'stuck') {
    return change(work, { ...free, state: 'waiting', next: null });
  }
  if (need === 'limit') {
    const moved = next
      ? goTo(free, next)
      : { ...free, state: 'waiting' as const };
    return settle(change(work, moved), request, copies);
  }
  if (need !== 'rounds' || !next) {
    throw new Error('This ticket is not waiting to be tried again.');
  }
  const note = `The review still failed: ${ticket.problem}`;
  return change(work, goTo({ ...free, note }, next));
};

const goHome = (ticket: SavedTicket) =>
  goTo(
    ticket,
    ticket.home ?? toBlockId({ step: ticket.step, agent: ticket.agent ?? '' })
  );

export const sendBack = (
  work: Work,
  id: number,
  note: string,
  copies: boolean
): Work => {
  const ticket = get(work, id);
  const next = goHome({ ...allow(ticket), note });
  return settle(change(work, next), ticket.request, copies);
};

/** Agents can say something late too, so this does not count as your yes. */
export const passOn = (
  work: Work,
  id: number,
  late: string,
  copies: boolean
): Work => {
  if (!late) return work;
  const ticket = get(work, id);
  const note = [late, ticket.note].filter(Boolean).join('\n\n');
  const told = { ...ticket, note };
  const isBuilt = isEntry(ticket) && ticket.state === 'ready';
  if (!isOver(ticket) && !isBuilt && ticket.step !== DONE) {
    return change(work, told);
  }
  return settle(change(work, goHome(told)), ticket.request, copies);
};

const addToBrief = (
  flow: Rules,
  work: Work,
  id: number,
  text: string
): Work => {
  const ticket = get(work, id);
  if (!isInFolder(ticket, flow.steps)) return work;
  const brief = `${ticket.brief}\n\nThe user added: ${text}`.trim();
  return change(work, { ...ticket, brief });
};

export const tell = (
  flow: Rules,
  before: Work,
  id: number,
  text: string,
  copies: boolean
): Moved => {
  const work = addToBrief(flow, before, id, text);
  const ticket = get(work, id);
  const { need, state, step, problem, home, next } = ticket;
  if (step === DONE) {
    throw new Error('This ticket is done. Send it as a new request.');
  }
  const picked = before.tickets.find(
    (each) => each.picked && each.swarm === ticket.swarm
  );
  if (picked && isEntry(ticket)) {
    const why = `${picked.id} was picked. Say it there if something should change.`;
    throw new Error(why);
  }
  if (state === 'ready' && next !== DONE) {
    const { request } = ticket;
    const main = work.tickets.find(
      (each) =>
        each.request === request && each.step === step && each.state !== 'ready'
    );
    const about = `About the part "${ticket.title}": ${text}`;
    if (main) return tell(flow, work, main.id, about, copies);
  }
  const said = `The user says: ${text}`;
  const speak = (to: string | null): Words[] => [
    { from: 'you', to, ticket: id, text },
  ];
  const kind = findKind(flow.steps, step);
  const isBuilding = kind === 'build';
  const isBuilt = home !== null && !isBuilding;
  if (state === 'working' || (state === 'waiting' && !isBuilt)) {
    const told = { ...ticket, note: addNote(ticket, said) };
    return { work: change(work, told), said: speak(findOwner(flow, ticket)) };
  }
  const isBack = need === 'limit' && ticket.isBack && !isBuilding;
  const isRefused =
    need === 'go' && kind === 'commit' && home && !ticket.isAllowed;
  if (!isRefused && (need === 'go' || need === 'stuck' || need === 'limit')) {
    const told = allow({ ...ticket, note: addNote(ticket, said) });
    const moved =
      isBack && next
        ? goTo(told, next)
        : {
            ...told,
            ...{ state: 'waiting' as const, need: null, next: null },
            problem: '',
          };
    return { work: change(work, moved), said: speak(findOwner(flow, moved)) };
  }
  const failed = need === 'rounds' ? `The review failed: ${problem}\n\n` : '';
  const builder = home ? readBlockId(home).agent : ticket.agent;
  return {
    work: sendBack(work, id, failed + said, copies),
    said: speak(builder),
  };
};

/** Where a ticket goes when nobody is on its step any more. */
const findRest = (flow: Rules, ticket: SavedTicket): string | null => {
  const route = findRoute(flow, ticket.route);
  const kind = findKind(flow.steps, ticket.step);
  if (!route || kind === 'build') return null;
  const isOn = (step: string) => route.blocks.some((one) => one.step === step);
  const ids = flow.steps.map(({ id }) => id);
  const at = ids.indexOf(
    kind ? ticket.step : readBlockId(ticket.home ?? '').step
  );
  if (at < 0) return listFrom(flow, route, START)[0]?.to ?? null;
  const later = ids.slice(at + 1).find(isOn);
  return later ? `${later}/` : DONE;
};

const skipEmpty = (flow: Rules, ticket: SavedTicket): SavedTicket => {
  const rest = listAt(flow, ticket).length ? null : findRest(flow, ticket);
  return rest ? goTo(ticket, rest) : ticket;
};

export const moveOn = (flow: Rules, work: Work, copies: boolean): Work =>
  work.tickets
    .filter(({ state }) => state === 'waiting')
    .reduce((before, saved) => {
      const old = isEntry(saved) ? saved : skipEmpty(flow, saved);
      if (old.state !== 'waiting') {
        return settle(change(before, old), old.request, copies);
      }
      const there = listAt(flow, old);
      const isGone = !!old.agent && !there.includes(old.agent);
      const ticket = isGone ? { ...old, agent: null } : old;
      const { step, request, runCount, runsFrom, cut } = ticket;
      // Your answer goes to somebody, so a ticket that asks has to have one.
      const agent = ticket.agent ?? there[0] ?? null;
      const yours = { ...ticket, agent, state: 'yours' } as const;
      const put = (next: SavedTicket) =>
        settle(change(before, next), request, copies);
      if (!there.length) {
        const problem =
          'Nobody on its route can build it. Put somebody there in Setup, then try again.';
        return put({ ...yours, need: 'stuck', problem });
      }
      if (findKind(flow.steps, step) === 'commit' && !ticket.isAllowed) {
        const only = there.length === 1 ? there[0] : '';
        const next = toBlockId({ step, agent: ticket.agent ?? only ?? '' });
        return put({ ...yours, need: 'go', next });
      }
      if (cut !== step && runCount - runsFrom >= flow.mostRuns) {
        const problem = `${runCount - runsFrom} agent runs went into this ticket, and that is your limit.`;
        return put({ ...yours, need: 'limit', problem });
      }
      if (ticket.tokens - ticket.tokensFrom >= flow.mostTokens) {
        return put({ ...yours, need: 'limit', problem: OUT_OF_TOKENS });
      }
      return ticket === saved ? before : put(ticket);
    }, work);

export const pickNext = (
  flow: Rules,
  { tickets }: Work,
  running: Running[],
  copies: boolean
): Running | null => {
  const busy = new Set(running.map(({ agent }) => agent));
  const { steps } = flow;
  const open = tickets.filter(({ step }) => step !== DONE);
  const isPlaceFree = (ticket: SavedTicket) =>
    copies || !listHolders(ticket, open, steps).length;

  const places = steps.map(({ id }) => id);
  const waiting = open
    .filter((ticket) => ticket.state === 'waiting' && isPlaceFree(ticket))
    .sort(
      (a, b) => places.indexOf(b.step) - places.indexOf(a.step) || a.id - b.id
    );
  const isStill = ({ request }: SavedTicket) =>
    !open.some(
      ({ request: other, state }) =>
        other === request && (state === 'working' || state === 'yours')
    );
  const ready =
    waiting.find((ticket) => !listBlockers(ticket, open, steps).length) ??
    // On a route of your own, two parts could wait for each other.
    waiting.find(isStill);
  if (!ready) return null;
  const all = listAt(flow, ready);
  const own = all.filter((name) => name === ready.agent);
  const able = own.length ? own : all;
  const agent = able.find((name) => !busy.has(name)) ?? able[0];
  return agent ? { ticket: ready.id, agent } : null;
};
