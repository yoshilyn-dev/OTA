import type { Result } from './results';
import type { SavedBoard, SavedTicket } from './savedBoard';

import type {
  FlowSchema,
  SaidSchema,
  StepSchema,
  WorkStepSchema,
} from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { STEPS, WORK_STEPS } from '~shared/steps';

type Work = Pick<SavedBoard, 'tickets' | 'nextId' | 'requests'>;
type Words = Pick<SaidSchema, 'from' | 'to' | 'ticket' | 'text'>;
type Moved = { work: Work; said: Words[] };
type Rules = Pick<FlowSchema, 'places' | 'share' | 'askAfter' | 'rounds'>;
type Running = { ticket: number; agent: string };

const listAt = (flow: Rules, step: string) =>
  flow.places.filter((place) => place.step === step).map(({ agent }) => agent);

export const findStep = (flow: Rules, after?: StepSchema) => {
  const from = after ? STEPS.indexOf(after) + 1 : 0;
  return WORK_STEPS.slice(from).find(
    (step) => step === 'doing' || listAt(flow, step).length
  );
};

const get = ({ tickets }: Work, id: number) => {
  const ticket = tickets.find((each) => each.id === id);
  if (ticket) return ticket;
  throw new Error('This ticket is no longer on the board.');
};

const change = (work: Work, ...changed: SavedTicket[]): Work => ({
  ...work,
  tickets: work.tickets.map(
    (ticket) => changed.find(({ id }) => id === ticket.id) ?? ticket
  ),
});

export const addNote = ({ note }: SavedTicket, text: string) =>
  [note, text].filter(Boolean).join('\n\n');

export const dropNote = (note: string, said: string) => {
  const at = said ? note.indexOf(said) : -1;
  if (at < 0) return note;
  const before = note.slice(0, at).trimEnd();
  const after = note.slice(at + said.length).trimStart();
  return [before, after].filter(Boolean).join('\n\n');
};

const goTo = (ticket: SavedTicket, step: WorkStepSchema): SavedTicket => ({
  ...ticket,
  step,
  state: 'waiting',
  need: null,
  problem: '',
  agent: step === 'doing' ? ticket.builder : null,
  at: ticket.step === step ? ticket.at : Date.now(),
});

const goOn = (flow: Rules, ticket: SavedTicket): SavedTicket => {
  const next = findStep(flow, ticket.step);
  if (next) return goTo(ticket, next);
  return { ...ticket, step: 'review', state: 'ready', need: null };
};

const settle = (work: Work, request: number, copies: boolean): Work => {
  const all = work.tickets.filter(
    (ticket) => ticket.request === request && ticket.step !== 'done'
  );
  const isReady = ({ step, state, need }: SavedTicket) =>
    step === 'review' && (state === 'ready' || need === 'merge');
  const first = all.find(isReady);
  if (!first) return work;
  if (!all.every(isReady)) {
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
    ticket.request === request && ticket.step !== 'done'
      ? {
          ...ticket,
          step: 'done',
          state: 'done',
          need: null,
          problem: '',
          at: Date.now(),
        }
      : ticket
  ),
});

export const addRequest = (flow: Rules, work: Work, wish: string): Work => {
  const step = findStep(flow);
  if (!step || !listAt(flow, 'doing').length) {
    throw new Error('Put somebody on In progress first, in Setup.');
  }
  const id = work.nextId;
  const line = wish.replace(/\s+/g, ' ').trim();
  const ticket: SavedTicket = {
    id,
    request: id,
    title: line.length > 60 ? `${line.slice(0, 59).trim()}…` : line,
    step,
    state: 'waiting',
    need: null,
    problem: '',
    agent: null,
    wish,
    brief: '',
    checks: [],
    rounds: 0,
    after: [],
    files: [],
    runs: [],
    at: Date.now(),
    note: '',
    builder: null,
    cut: null,
  };
  return { ...work, nextId: id + 1, tickets: [...work.tickets, ticket] };
};

export const takeResult = (
  flow: Rules,
  before: Work,
  id: number,
  result: Result,
  copies: boolean
): Moved => {
  const ticket: SavedTicket = {
    ...get(before, id),
    note: '',
    problem: '',
    cut: null,
  };
  const { request } = ticket;
  const from = ticket.agent ?? '';
  const asks = flow.askAfter.some((step) => step === result.step);
  const say = (to: string | null, text: string, about = id): Words => ({
    from,
    to,
    ticket: about,
    text,
  });
  const nextAgent = () => {
    const next = findStep(flow, result.step);
    return asks || !next ? 'you' : (listAt(flow, next)[0] ?? 'you');
  };
  const leave = (each: SavedTicket): SavedTicket =>
    asks ? { ...each, state: 'yours', need: 'go' } : goOn(flow, each);

  if (result.step === 'spec') {
    const { title, spec, checks, message } = result.value;
    const texts = checks.map((text) => ({ text, state: 'open' as const }));
    const next = leave({ ...ticket, title, brief: spec, checks: texts });
    const requests = { ...before.requests, [request]: { spec, commit: '' } };
    return {
      work: settle(change({ ...before, requests }, next), request, copies),
      said: [say(nextAgent(), message)],
    };
  }

  if (result.step === 'todo') {
    const { tickets: parts, commit } = result.value;
    const builders = listAt(flow, 'doing');
    const ids = parts.map((_, i) => (i ? before.nextId + i - 1 : id));
    const made = parts.map((part, i): SavedTicket => {
      const named = builders.find((name) => name === part.agent);
      const only = builders.length === 1 ? builders[0] : undefined;
      const texts = part.checks.length
        ? part.checks.map((text) => ({ text, state: 'open' as const }))
        : ticket.checks;
      const next = leave({
        ...ticket,
        id: ids[i] ?? id,
        title: part.title,
        brief: part.brief,
        checks: texts,
        builder: (flow.share === 'split' && named) || only || null,
        // Only earlier ones, so tickets never wait for each other.
        after: part.after.flatMap((place) =>
          place >= 1 && place <= i ? [ids[place - 1] ?? id] : []
        ),
        files: part.files,
        runs: i ? [] : ticket.runs,
      });
      return asks && i ? { ...next, state: 'ready', need: null } : next;
    });
    const kept = before.tickets.filter(
      (each) => each.request !== request || each.step === 'done'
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
          const { builder = null, id: about } = made[i] ?? {};
          return say(
            asks ? 'you' : (builder ?? builders[0] ?? null),
            message,
            about
          );
        }),
      ],
    };
  }

  const { message } = result.value;
  if (result.step === 'doing') {
    const builder = ticket.agent;
    if (!result.value.done) {
      const next = {
        ...ticket,
        builder,
        state: 'yours',
        need: 'stuck',
      } as const;
      return {
        work: change(before, { ...next, problem: message }),
        said: [say('you', message)],
      };
    }
    const note = `${nameAgent(from)} says: ${message}`;
    const next = leave({ ...ticket, builder, note });
    return {
      work: settle(change(before, next), request, copies),
      said: [say(nextAgent(), message)],
    };
  }

  const { passed, checks } = result.value;
  const judged: SavedTicket = {
    ...ticket,
    checks: ticket.checks.map(({ text }, i) => ({
      text,
      state: (checks[i] ?? passed) ? 'passed' : 'failed',
    })),
  };
  if (passed) {
    const next = { ...judged, state: 'ready' } as const;
    return {
      work: settle(change(before, next), request, copies),
      said: [say(ticket.builder ?? 'you', message)],
    };
  }
  if (ticket.rounds >= flow.rounds) {
    const next = { ...judged, state: 'yours', need: 'rounds' } as const;
    return {
      work: change(before, { ...next, problem: message }),
      said: [say('you', message)],
    };
  }
  const note = `${nameAgent(from)} sent it back: ${message}`;
  const next = goTo({ ...judged, note, rounds: ticket.rounds + 1 }, 'doing');
  return {
    work: settle(change(before, next), request, copies),
    said: [say(ticket.builder ?? listAt(flow, 'doing')[0] ?? null, message)],
  };
};

export const pass = (
  flow: Rules,
  work: Work,
  id: number,
  copies: boolean
): Work => {
  const ticket = get(work, id);
  const { request, need, step } = ticket;
  if (need === 'rounds') {
    const next = { ...ticket, state: 'ready', need: null } as const;
    return settle(change(work, { ...next, problem: '' }), request, copies);
  }
  if (need !== 'go') throw new Error('This ticket does not wait for a yes.');
  const all = work.tickets.filter(
    (each) =>
      each.request === request &&
      each.step === step &&
      (each.need === 'go' || each.state === 'ready')
  );
  const next = all.map((each) => goOn(flow, each));
  return settle(change(work, ...next), request, copies);
};

export const retry = (work: Work, id: number): Work => {
  const ticket = get(work, id);
  if (ticket.need === 'stuck') {
    return change(work, {
      ...ticket,
      state: 'waiting',
      need: null,
      problem: '',
    });
  }
  if (ticket.need !== 'rounds') {
    throw new Error('This ticket is not waiting to be tried again.');
  }
  const note = `The review still failed: ${ticket.problem}`;
  return change(work, goTo({ ...ticket, note }, 'doing'));
};

export const sendBack = (
  work: Work,
  id: number,
  note: string,
  copies: boolean
): Work => {
  const ticket = get(work, id);
  const next = goTo({ ...ticket, note }, 'doing');
  return settle(change(work, next), ticket.request, copies);
};

export const passOn = (
  work: Work,
  id: number,
  late: string,
  copies: boolean
): Work => {
  if (!late) return work;
  const ticket = get(work, id);
  const note = [late, ticket.note].filter(Boolean).join('\n\n');
  const isPassed =
    ['ready', 'done'].includes(ticket.state) || ticket.need === 'merge';
  return isPassed
    ? sendBack(work, id, note, copies)
    : change(work, { ...ticket, note });
};

const addToBrief = (work: Work, id: number, text: string): Work => {
  const ticket = get(work, id);
  if (ticket.step !== 'doing' && ticket.step !== 'review') return work;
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
  const work = addToBrief(before, id, text);
  const ticket = get(work, id);
  const { need, state, step, problem } = ticket;
  if (step === 'done') {
    throw new Error('This ticket is done. Send it as a new request.');
  }
  if (step === 'todo' && state === 'ready') {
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
  const isBuilt = step === 'review' && state === 'waiting';
  if (!isBuilt && (state === 'waiting' || state === 'working')) {
    const next = { ...ticket, note: addNote(ticket, said) };
    const to = ticket.agent ?? listAt(flow, step)[0] ?? null;
    return { work: change(work, next), said: speak(to) };
  }
  if (need === 'go' || need === 'stuck') {
    const note = addNote(ticket, said);
    const next = { ...ticket, note, state: 'waiting', need: null } as const;
    return {
      work: change(work, { ...next, problem: '' }),
      said: speak(ticket.agent),
    };
  }
  const failed = need === 'rounds' ? `The review failed: ${problem}\n\n` : '';
  return {
    work: sendBack(work, id, failed + said, copies),
    said: speak(ticket.builder),
  };
};

export const moveOn = (flow: Rules, work: Work, copies: boolean): Work => {
  const nobody = {
    state: 'yours',
    need: 'stuck',
    problem:
      'Nobody is on In progress. Put somebody there in Setup, then try again.',
  } as const;
  const lost = work.tickets.filter(
    ({ state, step }) => state === 'waiting' && !listAt(flow, step).length
  );
  return lost.reduce((next, ticket) => {
    const isLost = ticket.step === 'doing';
    const moved = isLost ? { ...ticket, ...nobody } : goOn(flow, ticket);
    return settle(change(next, moved), ticket.request, copies);
  }, work);
};

const toPath = (file: string) =>
  file.replaceAll('\\', '/').replace(/^\.\//, '').toLowerCase();

const isApart = (some: SavedTicket[], others: SavedTicket[]) => {
  if ([...some, ...others].some(({ files }) => !files.length)) return false;
  const taken = new Set(some.flatMap(({ files }) => files.map(toPath)));
  return !others.some(({ files }) =>
    files.some((file) => taken.has(toPath(file)))
  );
};

export const pickNext = (
  flow: Rules,
  { tickets }: Work,
  running: Running[],
  copies: boolean
): Running | null => {
  const busy = new Set(running.map(({ agent }) => agent));
  const isIn = (ticket: SavedTicket, step: WorkStepSchema) =>
    ticket.step === step &&
    (ticket.state === 'waiting' || ticket.state === 'working');
  const open = tickets.filter(({ step }) => step !== 'done');
  const inFolder = open.filter(
    ({ step }) => step === 'doing' || step === 'review'
  );
  const started = inFolder.filter(
    ({ step, state, runs }) =>
      step === 'review' ||
      state === 'working' ||
      runs.some((run) => run.step === 'doing')
  );
  const listFrom = (request: number) =>
    inFolder.filter((each) => each.request === request);
  // Judged per request, or two could wait for each other's tickets forever.
  const isFree = (request: number) =>
    started.some((each) => each.request === request) ||
    started.every((each) => isApart(listFrom(request), listFrom(each.request)));

  const mayStart = (ticket: SavedTicket) => {
    const { step, request, after } = ticket;
    if (step !== 'doing' && step !== 'review') return true;
    // Without copies all requests are built in the same folder.
    if (!copies && !isFree(request)) return false;
    const sisters = open.filter((each) => each.request === request);
    // They share one copy: nobody can judge what is still being changed.
    if (step === 'review') return !sisters.some((each) => isIn(each, 'doing'));
    const isJudged = sisters.some(
      (each) => each.step === 'review' && each.state === 'working'
    );
    const isEarly = sisters.some(
      (each) => after.includes(each.id) && each.step !== 'review'
    );
    return !isJudged && !isEarly;
  };

  const waiting = open
    .filter(({ state }) => state === 'waiting')
    .sort(
      (a, b) => STEPS.indexOf(b.step) - STEPS.indexOf(a.step) || a.id - b.id
    );
  for (const ticket of waiting.filter(mayStart)) {
    const all = listAt(flow, ticket.step);
    const own = all.filter((name) => name === ticket.agent);
    const able = own.length ? own : all;
    const agent = able.find((name) => !busy.has(name)) ?? able[0];
    if (agent) return { ticket: ticket.id, agent };
  }
  return null;
};
