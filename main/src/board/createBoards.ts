import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';

import type { createAgents } from '../agents/createAgents';
import type { createAsks } from '../chats/createAsks';
import type { createClaude } from '../claude/createClaude';
import type { createCopies } from '../copies/createCopies';
import { createStore } from '../createStore';

import { createPages } from './createPages';
import type { createSetup } from './createSetup';
import {
  addNote,
  addRequest,
  dropNote,
  findOwner,
  finish,
  isEntry,
  moveOn,
  OUT_OF_TOKENS,
  pass,
  passOn,
  pickNext,
  retry,
  sendBack,
  takeResult,
  tell,
} from './flow';
import { judgeLimit } from './judgeLimit';
import type { WholeBoard } from './listNews';
import { listNumbers } from './listNumbers';
import { findJob, findRoute, listWays } from './listWays';
import { markChanged } from './markChanged';
import type { Limit } from './readLimit';
import { readRules } from './readRules';
import { readUsage } from './readUsage';
import type { Picked } from './results';
import {
  type SavedBoard,
  type SavedTicket,
  savedBoardSchema,
} from './savedBoard';
import { startRun } from './startRun';
import {
  callPicks,
  findSwarmJob,
  isOutdated,
  listSwarm,
  planSwarm,
  readBuilds,
  takeSwarmResult,
} from './swarm';
import { writePick } from './writePick';
import { writeFollowUp, writePrompt } from './writePrompt';

import type {
  BoardMoodSchema,
  BoardSchema,
  FlowSchema,
  SaidSchema,
} from '~shared/board';
import type { RequestPayload } from '~shared/contract';
import { isResting } from '~shared/isResting';
import { nameAgent } from '~shared/nameAgent';
import { usesFolder } from '~shared/routes/listBlockers';
import { listUsable } from '~shared/routes/listUsable';
import { DONE } from '~shared/steps';

type Words = Omit<SaidSchema, 'id' | 'at'>;
type Work = Pick<SavedBoard, 'tickets' | 'nextId' | 'requests'>;

type Run = {
  ticket: number;
  request: number;
  agent: string;
  act: string;
  tokens: number;
  live?: ReturnType<typeof startRun>;
  /** `again`: what it looks at has changed. */
  ended?: 'stop' | 'pause' | 'drop' | 'limit' | 'again';
  over: Promise<void>;
};

type Board = {
  saved: SavedBoard;
  store: ReturnType<typeof createStore<SavedBoard>>;
  flow: FlowSchema;
  copies: boolean;
  runs: Map<number, Run>;
  asks: BoardSchema['asks'];
  mails: Map<number, number>;
  saving: Promise<void>;
  held: Map<number, string>;
  pastUntil: number;
  shows?: NodeJS.Timeout;
  shown: WholeBoard | null;
};

type Props = {
  folder: string;
  claude: Pick<ReturnType<typeof createClaude>, 'open' | 'usage'>;
  asks: ReturnType<typeof createAsks>;
  agents: Pick<ReturnType<typeof createAgents>, 'list'>;
  setup: Pick<ReturnType<typeof createSetup>, 'readFlow'>;
  copies: ReturnType<typeof createCopies>;
  findChatEnd: (chatId: string) => Promise<number>;
  checkFolder: (path: string) => Promise<void>;
  /** The window gets the page. News can be about any ticket. */
  emit: (
    board: BoardSchema,
    now: WholeBoard,
    before: WholeBoard | null
  ) => void;
};

const SHOW_AFTER = 60;
const CHECK_AFTER = 5 * 60_000;
const MOST_SAID = 300;
const MOST_MAILS = 10;
const STOPPED = {
  state: 'yours',
  need: 'stuck',
  problem: 'You stopped it.',
} as const;
const LIMITED = { state: 'yours', need: 'limit', next: null } as const;
const MERGING = 'This is being merged right now.';
const LEAVING = 'This is being thrown away right now.';
const SWARMING = 'This is becoming a swarm right now.';
const RULES = ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md'];

const toFile = (project: string) => {
  const path = resolve(project).toLowerCase();
  const code = createHash('sha256').update(path).digest('hex').slice(0, 10);
  return `${basename(path).replace(/[^a-z0-9]+/g, '-')}-${code}.json`;
};

const explain = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const createBoards = (props: Props) => {
  const { folder, claude, asks, agents, setup, copies, emit } = props;
  const boards = new Map<string, Promise<Board>>();
  const ready = new Set<Board>();
  let limit: Limit | null = null;
  let limitTimer: NodeJS.Timeout | undefined;
  let checkedAt = 0;
  let closing = false;
  let opening: Promise<unknown> = Promise.resolve();

  const findLimit = ({ flow, pastUntil }: Board) =>
    judgeLimit(limit, flow.pauseAt, pastUntil, Date.now());

  const openPages = ({ saved, flow, copies, runs }: Board) =>
    createPages({ tickets: saved.tickets, steps: flow.steps, copies, runs });

  const describe = (board: Board): BoardSchema => {
    const pages = openPages(board);
    return {
      project: board.saved.project,
      steps: pages.listSteps(),
      next: pages.countNext(),
      asks: board.asks,
      said: board.saved.said.slice(-MOST_SAID),
      paused: board.saved.paused,
      copies: board.copies,
      limit: findLimit(board),
    };
  };

  const readWhole = (board: Board): WholeBoard => ({
    tickets: board.saved.tickets,
    asks: board.asks,
    paused: board.saved.paused,
    limit: findLimit(board),
  });

  const show = (board: Board) => {
    board.shows ??= setTimeout(() => {
      board.shows = undefined;
      if (closing) return;
      const before = board.shown;
      board.shown = readWhole(board);
      emit(describe(board), board.shown, before);
    }, SHOW_AFTER);
  };

  const change = (
    board: Board,
    next: Partial<SavedBoard>,
    said: Words[] = []
  ) => {
    const words = said.map((each) => ({
      ...each,
      id: randomUUID(),
      at: Date.now(),
    }));
    const saved = { ...board.saved, ...next };
    board.saved = {
      ...saved,
      tickets: markChanged(board.saved.tickets, saved.tickets, Date.now()),
      said: [...board.saved.said, ...words].slice(-MOST_SAID),
    };
    board.saving = board.store.change(() => board.saved).catch(console.error);
    show(board);
  };

  const find = (board: Board, id: number) => {
    const ticket = board.saved.tickets.find((each) => each.id === id);
    if (ticket) return ticket;
    throw new Error('This ticket is no longer on the board.');
  };

  const edit = (board: Board, id: number, part: Partial<SavedTicket>) => {
    const tickets = board.saved.tickets.map((ticket) =>
      ticket.id === id ? { ...ticket, ...part } : ticket
    );
    change(board, { tickets });
  };

  const say = (board: Board, text: string, ticket: number | null) =>
    change(board, {}, [{ from: 'you', to: null, ticket, text }]);

  const hold = async <T>(
    board: Board,
    requests: number[],
    why: string,
    work: () => Promise<T>
  ) => {
    const held = requests.map((request) => board.held.get(request));
    const other = held.find((each) => each);
    if (other) throw new Error(other);
    for (const request of requests) board.held.set(request, why);
    try {
      return await work();
    } finally {
      for (const request of requests) board.held.delete(request);
    }
  };

  const openFree = async (project: string, id: number) => {
    const board = await open(project);
    const why = board.held.get(find(board, id).request);
    if (why) throw new Error(why);
    return board;
  };

  const refresh = async (board: Board) => {
    const { project, tickets } = board.saved;
    board.flow = await setup.readFlow(project);
    const isBusy = tickets.some((each) => usesFolder(each, board.flow.steps));
    if (!isBusy) board.copies = await copies.canCopy(project);
  };

  const read = async (project: string, file: string): Promise<Board> => {
    const path = join(folder, file);
    const store = createStore(path, savedBoardSchema, {
      project,
      nextId: 1,
      paused: false,
      tickets: [],
      said: [],
      requests: {},
    });
    // An empty board would hide its tickets, and the next change replace them.
    const saved = await store.readOrFail().catch((cause) => {
      const why = `Its saved file could not be read, and was left as it is: ${path}`;
      throw new Error(why, { cause });
    });
    const board: Board = {
      saved,
      store,
      flow: await setup.readFlow(project),
      copies: await copies.canCopy(project),
      runs: new Map(),
      asks: [],
      mails: new Map(),
      saving: Promise.resolve(),
      held: new Map(),
      pastUntil: 0,
      shown: null,
    };
    board.shown = readWhole(board);
    // Nothing starts by itself when you open the app.
    const cut = saved.tickets.filter(
      ({ state }) =>
        state === 'working' || (state === 'waiting' && !saved.paused)
    );
    if (cut.length) {
      const tickets = saved.tickets.map((ticket) =>
        cut.includes(ticket) ? { ...ticket, state: 'waiting' as const } : ticket
      );
      const text = `The app was closed before ${listNumbers(cut.map(({ id }) => id))} got done. Resume to go on.`;
      change(board, { tickets, paused: true }, [
        { from: 'you', to: null, ticket: null, text },
      ]);
    }
    ready.add(board);
    return board;
  };

  const open = async (project: string): Promise<Board> => {
    await props.checkFolder(project);
    const file = toFile(project);
    const known = boards.get(file) ?? read(project, file);
    boards.set(file, known);
    known.catch(() => boards.delete(file));
    return known;
  };

  const openAll = async () => {
    const files = await readdir(folder).catch(() => []);
    await Promise.all(
      files
        .filter((file) => file.endsWith('.json') && !boards.has(file))
        .map(async (file) => {
          const text = await readFile(join(folder, file), 'utf8');
          const { project } = savedBoardSchema.parse(JSON.parse(text));
          await open(project);
        })
        // Its folder can be gone, or no longer trusted.
        .map((opening) => opening.catch(() => undefined))
    );
  };

  const countRuns = () =>
    [...ready].reduce((sum, { runs }) => sum + runs.size, 0);

  const startWaiting = (board: Board) => {
    const { flow, saved, copies: isCopy } = board;
    const picks = callPicks(flow, saved, (request) => board.held.has(request));
    const moved = moveOn(flow, picks, isCopy);
    if (moved !== saved) change(board, moved);
    for (const run of board.runs.values()) {
      if (isOutdated(board.saved, run.ticket)) end(run, 'again');
    }
    while (
      !closing &&
      !board.saved.paused &&
      !isResting(findLimit(board)) &&
      countRuns() < flow.atOnce
    ) {
      const running = [...board.runs.values()];
      const tickets = board.saved.tickets.map((ticket) =>
        board.held.has(ticket.request)
          ? { ...ticket, state: 'working' as const }
          : ticket
      );
      const work = { ...board.saved, tickets };
      const next = pickNext(flow, work, running, isCopy);
      if (!next) return;
      start(board, next);
    }
  };

  const goOn = () => {
    for (const board of ready) startWaiting(board);
  };

  const takeLimit = (next: Limit) => {
    const isSame = limit?.used === next.used && limit.until === next.until;
    limit = next;
    if (isSame) return;
    clearTimeout(limitTimer);
    limitTimer = setTimeout(
      () => {
        for (const board of ready) show(board);
        goOn();
      },
      Math.max(0, next.until - Date.now()) + 5000
    );
    for (const board of ready) show(board);
  };

  /** Until an agent runs, only this tells how much you have used. */
  const checkLimit = async () => {
    if (Date.now() - checkedAt < CHECK_AFTER) return;
    checkedAt = Date.now();
    const before = limit;
    const next = readUsage(await claude.usage());
    if (!next || closing || limit !== before) return;
    takeLimit(next);
    goOn();
  };

  const deliver = (board: Board, run: Run, to: string, text: string) => {
    const name = to.trim().toLowerCase().replace(/\s+/g, '-');
    const { ticket, request, agent } = run;
    const words = (receiver: string) => [
      { from: agent, to: receiver, ticket, text },
    ];
    if (name === 'user' || name === 'you') {
      change(board, {}, words('you'));
      return 'The user can read it now. Do not wait for an answer.';
    }
    const count = (board.mails.get(ticket) ?? 0) + 1;
    if (count > MOST_MAILS) {
      return 'Those were enough messages for this ticket. Go on without more.';
    }
    const mate = board.saved.tickets.find(
      (each) =>
        each.request === request &&
        each.id !== ticket &&
        each.agent === name &&
        (each.state === 'working' || each.state === 'waiting')
    );
    if (!mate)
      return `${to} is not working on this request. Go on without them.`;
    board.mails.set(ticket, count);
    const said = `${nameAgent(agent)} says to you: ${text}`;
    edit(board, mate.id, { note: addNote(mate, said) });
    change(board, {}, words(name));
    return board.runs.get(mate.id)?.live?.say(said)
      ? 'Delivered. If they answer, it arrives by itself.'
      : 'They will read it when they go on. Do not wait for an answer.';
  };

  const mark = (board: Board, id: number, place: number, passed: boolean) => {
    const { checks, marks } = find(board, id);
    if (!checks[place - 1]) return `This ticket has ${checks.length} checks.`;
    edit(board, id, { marks: { ...marks, [place]: passed } });
    return 'Marked.';
  };

  const prepare = async (board: Board, run: Run) => {
    const { project } = board.saved;
    const { flow } = board;
    const ticket = find(board, run.ticket);
    const { step } = ticket;
    const swarmJob = findSwarmJob(ticket);
    const ways = swarmJob ? [] : listWays(flow, ticket);
    const job = swarmJob ?? findJob(flow, step, ways);
    const all = await agents.list(project);
    const agent = all.find(({ name }) => name === run.agent);
    if (!agent) throw new Error(`${nameAgent(run.agent)} has no md file.`);
    const mayCommit = job === 'commit' && ticket.isAllowed && !board.copies;
    if (mayCommit && !agent.may.includes('run')) {
      const problem = `${nameAgent(run.agent)} may not run commands, so it can’t commit. Allow that in Setup, then try again.`;
      throw new Error(problem);
    }
    const place = board.copies
      ? await copies.open(project, run.request, flow.bring)
      : { folder: project, root: project, copy: project };

    const old = ticket.runs.find(
      (each) => each.agent === run.agent && each.step === step
    );
    const isResumed = !!old && (await props.findChatEnd(old.chatId)) > 0;
    const chatId = isResumed ? old.chatId : randomUUID();
    const route = findRoute(flow, ticket.route);
    const routes = ticket.route && route ? [route] : listUsable(flow);
    const names = routes.flatMap(({ blocks }) => blocks.map((b) => b.agent));
    const mates = all.filter(
      ({ name }) => name !== run.agent && names.includes(name)
    );
    const missing = [...RULES, ...agent.reads].filter(
      (path) =>
        !existsSync(join(place.folder, path)) && existsSync(join(project, path))
    );
    const missed = missing.map((path) => join(project, path));
    const builds =
      job === 'pick'
        ? await readBuilds(copies, board.saved, ticket, flow.bring)
        : [];
    return {
      agent: {
        ...agent,
        model: ticket.model ?? agent.model,
        effort: ticket.effort ?? agent.effort,
      },
      step,
      job,
      ways,
      place: { ...place, mayCommit },
      chatId,
      isResumed,
      rules: await readRules(project),
      write: (now: SavedTicket) => {
        if (job === 'pick') return writePick(now, builds, missed);
        // In that chat it may have been the one who picks, with other rules.
        const isReview = job === 'check' && now.picked;
        if (isResumed && !isReview) return writeFollowUp(job, now);
        return writePrompt({
          job,
          ways,
          routes,
          ticket: now,
          spec: board.saved.requests[run.request]?.spec ?? '',
          mates,
          copy: board.copies ? place.copy : null,
          missing: missed,
        });
      },
    };
  };

  /** Null when that can't be told right now. */
  const listChanged = ({ saved }: Board, request: number) =>
    copies.listChanges(saved.project, request).catch(() => null);

  /** What was changed so far, as a short code. Empty when it is not known. */
  const markChanges = async (board: Board, request: number) => {
    const changes = board.copies && (await listChanged(board, request));
    if (!changes) return '';
    return createHash('sha256').update(JSON.stringify(changes)).digest('hex');
  };

  const countIn = (board: Board, run: Run) => {
    const { tokens } = run;
    const ticket = board.saved.tickets.find(({ id }) => id === run.ticket);
    run.tokens = 0;
    if (!ticket || !tokens) return;
    edit(board, ticket.id, { tokens: ticket.tokens + tokens });
  };

  /** An answer changes no files, so there is nothing to merge. */
  const isAnswer = async (board: Board, next: Work, request: number) => {
    const all = next.tickets.filter((each) => each.request === request);
    return (
      all.some(({ need }) => need === 'merge') &&
      all.every(({ home }) => !home) &&
      (await listChanged(board, request))?.length === 0
    );
  };

  const takeOver = async (
    board: Board,
    { ticket, request }: Run,
    result: Parameters<typeof takeResult>[3] | Picked,
    isUnchanged: boolean
  ) => {
    const { flow } = board;
    const take = (isCopy: boolean) => {
      const { saved } = board;
      const known = find(board, ticket);
      const { note: late } = known;
      if (result.job === 'pick' || (result.job === 'build' && isEntry(known))) {
        const { work, said, heir } = takeSwarmResult(
          flow,
          saved,
          known,
          result
        );
        return { work: passOn(work, heir, late, isCopy), said };
      }
      const { work, said } = takeResult(
        ...([flow, saved, ticket, result, isCopy, isUnchanged] as const)
      );
      return { work: passOn(work, ticket, late, isCopy), said };
    };
    const isDone =
      board.copies && (await isAnswer(board, take(true).work, request));
    if (closing || !board.saved.tickets.some(({ id }) => id === ticket)) return;
    // You can have said something in the meantime.
    const { work, said } = take(board.copies && !isDone);
    change(board, work, said);
    const isOpen = work.tickets.some(
      (each) => each.request === request && each.step !== DONE
    );
    if (!isDone || isOpen) return;
    await copies.remove(board.saved.project, request).catch(console.error);
  };

  const settle = async (
    board: Board,
    run: Run,
    outcome: Awaited<ReturnType<typeof startRun>['finished']>,
    isUnchanged = false
  ) => {
    const { ticket } = run;
    if (closing || run.ended === 'drop') return;
    countIn(board, run);
    if (run.ended === 'again') return edit(board, ticket, { state: 'waiting' });
    // It can have been done just before you stopped it.
    if (outcome.kind === 'result') {
      return takeOver(board, run, outcome.result, isUnchanged);
    }
    if (run.ended === 'pause') return edit(board, ticket, { state: 'waiting' });
    if (outcome.kind === 'failed' && findLimit(board)?.state === 'full') {
      return edit(board, ticket, { state: 'waiting' });
    }
    if (run.ended === 'stop') return edit(board, ticket, STOPPED);
    if (run.ended === 'limit') {
      return edit(board, ticket, { ...LIMITED, problem: OUT_OF_TOKENS });
    }
    if (outcome.kind === 'limit') {
      return edit(board, ticket, { ...LIMITED, problem: outcome.problem });
    }
    const problem =
      outcome.kind === 'failed'
        ? outcome.problem
        : 'It stopped because you said no.';
    edit(board, ticket, { ...STOPPED, problem });
  };

  const work = async (board: Board, run: Run) => {
    const { ticket, agent } = run;
    try {
      const { write, ...plan } = await prepare(board, run);
      const { chatId, step, job } = plan;
      const asked = find(board, ticket);
      const isNew = asked.cut !== step;
      const isAgain = asked.isBack && job === 'build';
      const before =
        isNew && isAgain ? await markChanges(board, run.request) : asked.before;
      // Nothing may wait between this and the start, or a stop gets lost.
      if (run.ended || closing) return settle(board, run, { kind: 'stopped' });
      const now = find(board, ticket);
      const others = now.runs.filter(
        (each) => each.agent !== agent || each.step !== step
      );
      const runs = [...others, { agent, step, chatId }];
      const runCount = now.runCount + (isNew ? 1 : 0);
      const hasActed = !isNew && now.hasActed;
      edit(board, ticket, { runs, runCount, cut: step, before, hasActed });
      const { mostTokens } = board.flow;
      run.live = startRun({
        ...plan,
        prompt: write(now),
        note: now.note,
        claude,
        asks,
        onSend: (to, text) => deliver(board, run, to, text),
        onMark: (place, passed) => mark(board, ticket, place, passed),
        onRead: (said) => {
          const { note } = find(board, ticket);
          edit(board, ticket, { note: said.reduce(dropNote, note) });
        },
        onAct: (act) => {
          run.act = act;
          show(board);
        },
        onChange: () => edit(board, ticket, { hasActed: true }),
        onAsk: (ask) => {
          board.asks = [...board.asks, { ticket, agent, ask }];
          show(board);
        },
        onAnswered: (askId) => {
          board.asks = board.asks.filter(({ ask }) => ask.id !== askId);
          show(board);
        },
        onLimit: takeLimit,
        onTokens: (tokens) => {
          if (run.ended || tokens === run.tokens) return;
          run.tokens = tokens;
          show(board);
          const { tokens: known, tokensFrom } = find(board, ticket);
          if (known - tokensFrom + tokens >= mostTokens) end(run, 'limit');
        },
      });
      const outcome = await run.live.finished;
      const after = isAgain ? await markChanges(board, run.request) : '';
      const isSame =
        before && after ? before === after : !find(board, ticket).hasActed;
      const isUnchanged = isAgain && isSame;
      await settle(board, run, outcome, isUnchanged);
    } catch (error) {
      await settle(board, run, { kind: 'failed', problem: explain(error) });
    }
  };

  const start = (board: Board, next: { ticket: number; agent: string }) => {
    const { request } = find(board, next.ticket);
    const run: Run = {
      ...next,
      request,
      act: '',
      tokens: 0,
      over: Promise.resolve(),
    };
    board.runs.set(next.ticket, run);
    edit(board, next.ticket, {
      state: 'working',
      agent: next.agent,
      need: null,
      problem: '',
    });
    run.over = work(board, run).finally(() => {
      board.runs.delete(next.ticket);
      board.asks = board.asks.filter(({ ticket }) => ticket !== next.ticket);
      show(board);
      goOn();
    });
  };

  const end = (run: Run, why: Run['ended']) => {
    run.ended ??= why;
    run.live?.stop();
    return run.over;
  };

  const apply = (board: Board, next: Work, said: Words[] = []) => {
    change(board, next, said);
    startWaiting(board);
  };

  const listRequest = (board: Board, id: number) => {
    const { request } = find(board, id);
    const tickets = board.saved.tickets.filter(
      (each) => each.request === request && each.step !== DONE
    );
    return { request, ids: tickets.map((ticket) => ticket.id), tickets };
  };

  /** The ones that go when this one is merged or thrown away. */
  const listRivals = ({ saved }: Board, ticket: SavedTicket) =>
    ticket.picked
      ? listSwarm(saved, ticket).filter(({ id }) => id !== ticket.id)
      : [];

  const create = async (payload: RequestPayload<'createTicket'>) => {
    const { project, text, ...choice } = payload;
    const board = await open(project);
    await refresh(board);
    const { flow, saved } = board;
    // It checks that somebody can build it, before anything is made.
    addRequest(flow, saved, text, choice);
    const nextId = board.copies
      ? await copies.reserve(project, saved.nextId)
      : saved.nextId;
    const next = addRequest(flow, { ...board.saved, nextId }, text, choice);
    const made = next.tickets.find(({ id }) => id === nextId);
    const to = made ? findOwner(flow, made) : null;
    if (!board.copies && !saved.tickets.length) {
      const why =
        'This folder has no git history yet, so agents change your files directly. Requests only run together when they change different files.';
      say(board, why, null);
    }
    apply(board, next, [{ from: 'you', to, ticket: nextId, text }]);
    return { ticket: nextId };
  };

  /** Its number counts as used at once, or a split could take it too. */
  const openNew = async (board: Board, made: number[]) => {
    const { project, nextId } = board.saved;
    const request = await copies.reserve(project, nextId);
    made.push(request);
    if (closing) throw new Error('The app was closed.');
    if (request < board.saved.nextId) {
      throw new Error('Another ticket took this number. Try again.');
    }
    change(board, { nextId: request + 1 });
    await copies.open(project, request, board.flow.bring);
  };

  const startSwarm = async (payload: RequestPayload<'startSwarm'>) => {
    const { project, agents: count, ...order } = payload;
    const board = await open(project);
    await refresh(board);
    if (!(await copies.canCopy(project))) {
      throw new Error('A swarm needs git history in this folder.');
    }
    if (!board.copies) {
      const why =
        'Other tickets still change your files directly. Start the swarm once they are done.';
      throw new Error(why);
    }
    const old = order.ticket ? [find(board, order.ticket).request] : [];
    const make = planSwarm(board.flow, board.saved, order);
    const swarm = hold(board, old, SWARMING, async () => {
      const made: number[] = [];
      try {
        while (made.length < count) await openNew(board, made);
        if (closing) throw new Error('The app was closed.');
      } catch (error) {
        for (const request of made) {
          await copies.remove(project, request).catch(console.error);
        }
        throw error;
      }
      const { work, said } = make(board.saved, made);
      change(board, work, said);
      for (const request of old) {
        await copies.remove(project, request).catch(console.error);
      }
      return made;
    });
    opening = Promise.allSettled([opening, swarm]);
    try {
      return { tickets: await swarm };
    } finally {
      startWaiting(board);
    }
  };

  const message = async (payload: RequestPayload<'messageTicket'>) => {
    const { project, ticket, text } = payload;
    const board = await openFree(project, ticket);
    const { flow, saved, copies: isCopy } = board;
    const next = tell(flow, saved, ticket, text, isCopy);
    const running = [...board.runs.values()].filter(({ ended }) => !ended);
    apply(board, next.work, next.said);
    for (const said of next.said) {
      const run = running.find((each) => each.ticket === said.ticket);
      run?.live?.say(`The user says: ${said.text}`);
    }
  };

  const merge = async ({ project, ticket }: RequestPayload<'mergeTicket'>) => {
    const board = await openFree(project, ticket);
    const { request, tickets, ids } = listRequest(board, ticket);
    const asked = tickets.find(({ need }) => need === 'merge');
    const isReady = tickets.every(
      ({ state, need }) => state === 'ready' || need === 'merge'
    );
    if (!asked || !isReady) {
      throw new Error('This is not ready to be merged yet.');
    }
    if ([...board.held.values()].includes(MERGING)) {
      throw new Error('One merge at a time, please.');
    }
    const { title, id } = asked;
    const rivals = listRivals(board, asked).map((each) => each.request);
    const requests = [request, ...rivals];
    const line = board.saved.requests[request]?.commit.trim().split('\n')[0];
    const name = `feat: ${title.charAt(0).toLowerCase()}${title.slice(1)}`;
    await hold(board, requests, MERGING, async () => {
      const done = await copies.merge(project, request, line || name);
      const files = done.conflicts.join(', ');
      if (files) {
        const note = `The project changed in the meantime, and git could not put these files together: ${files}. Solve the conflict marks in them so that both changes keep working. Everything else was reviewed already.`;
        change(board, sendBack(board.saved, id, note, board.copies));
        const why = `Your folder changed in the same places (${files}), so ${id} goes back to be fitted in.`;
        return say(board, why, id);
      }
      change(board, requests.reduce<Work>(finish, board.saved));
      say(board, `You merged ${listNumbers(ids)}.`, id);
      for (const each of requests) {
        await copies.remove(project, each).catch((error) => {
          const why = `The separate copy could not be removed: ${explain(error)}`;
          say(board, why, id);
        });
      }
    });
    startWaiting(board);
  };

  const discard = async (payload: RequestPayload<'discardTicket'>) => {
    const { project, ticket } = payload;
    const board = await openFree(project, ticket);
    const { request, tickets } = listRequest(board, ticket);
    if (!tickets.length) throw new Error('This ticket is done already.');
    const asked = find(board, ticket);
    const rivals = listRivals(board, asked);
    const ids = [...tickets, ...rivals].map(({ id }) => id);
    // The picked one goes last, so you can try again when one is still in use.
    const requests = [...rivals.map((each) => each.request), request];
    const swarm = listSwarm(board.saved, asked).map(({ id }) => id);
    const runs = [...board.runs.values()];
    const own = runs.filter((run) => requests.includes(run.request));
    const picks = runs.filter(
      (run) =>
        !own.includes(run) &&
        swarm.includes(run.ticket) &&
        find(board, run.ticket).isPicking
    );
    const isGoing = (each: SavedTicket) =>
      requests.includes(each.request) && each.step !== DONE;
    try {
      await hold(board, requests, LEAVING, async () => {
        await Promise.all([
          ...own.map((run) => end(run, 'drop')),
          ...picks.map((run) => end(run, 'again')),
        ]);
        try {
          for (const each of requests) {
            if (board.copies) await copies.remove(project, each);
            const left = board.saved.tickets.filter(
              (one) => one.request !== each || !isGoing(one)
            );
            const { [each]: _, ...others } = board.saved.requests;
            change(board, { tickets: left, requests: others });
          }
        } catch (error) {
          const open = board.saved.tickets.filter(
            (each) =>
              isGoing(each) && ['waiting', 'working'].includes(each.state)
          );
          for (const { id } of open) edit(board, id, STOPPED);
          throw error;
        }
        const kept = board.copies
          ? ''
          : ' What they changed in your folder stays.';
        const numbers = listNumbers(ids.toSorted((a, b) => a - b));
        say(board, `You threw away ${numbers}.${kept}`, null);
      });
    } finally {
      startWaiting(board);
    }
  };

  const pause = async ({ project, paused }: RequestPayload<'pauseBoard'>) => {
    const board = await open(project);
    change(board, { paused });
    if (!paused) return startWaiting(board);
    await Promise.all([...board.runs.values()].map((run) => end(run, 'pause')));
  };

  const goPast = async (project: string) => {
    const board = await open(project);
    board.pastUntil = limit?.until ?? 0;
    show(board);
    startWaiting(board);
  };

  const list = async (): Promise<BoardMoodSchema[]> => {
    await openAll();
    return [...ready].map(({ saved, runs, asks: waiting }) => ({
      project: saved.project,
      working: runs.size,
      yours:
        saved.tickets.filter(({ state }) => state === 'yours').length +
        new Set(waiting.map(({ ticket }) => ticket)).size,
    }));
  };

  type Payload = RequestPayload<'passTicket'>;
  return {
    list,
    read: async (project: string) => {
      const board = await open(project);
      await refresh(board);
      checkLimit().catch(console.error);
      return describe(board);
    },
    listTickets: async (page: RequestPayload<'listTickets'>) => {
      const { project, step, offset, limit } = page;
      return openPages(await open(project)).list(step, offset, limit);
    },
    readTicket: async ({ project, ticket: id }: Payload) => {
      const board = await open(project);
      const ticket = openPages(board).find(id);
      const own = board.asks.filter(({ ticket }) => ticket === id);
      return ticket && { ...ticket, asks: own };
    },
    refresh: async (project: string) => {
      const board = await open(project);
      await refresh(board);
      show(board);
      startWaiting(board);
    },
    create,
    startSwarm,
    message,
    pass: async ({ project, ticket }: Payload) => {
      const board = await openFree(project, ticket);
      apply(board, pass(board.flow, board.saved, ticket, board.copies));
    },
    retry: async ({ project, ticket }: Payload) => {
      const board = await openFree(project, ticket);
      apply(board, retry(board.saved, ticket, board.copies));
    },
    stop: async ({ project, ticket }: Payload) => {
      const run = (await openFree(project, ticket)).runs.get(ticket);
      if (run) await end(run, 'stop');
    },
    listChanges: async ({ project, ticket }: Payload) => {
      const board = await open(project);
      if (!board.copies) return [];
      return copies.listChanges(project, find(board, ticket).request);
    },
    merge,
    discard,
    pause,
    goPast,
    isTicketChat: (chatId: string) =>
      [...ready].some(({ saved }) =>
        saved.tickets.some(({ runs }) =>
          runs.some((each) => each.chatId === chatId)
        )
      ),
    findMood: (): 'asking' | 'working' | 'quiet' => {
      if ([...ready].some((board) => board.asks.length)) return 'asking';
      return countRuns() ? 'working' : 'quiet';
    },
    closeAll: async () => {
      closing = true;
      clearTimeout(limitTimer);
      for (const board of ready) {
        clearTimeout(board.shows);
        for (const run of board.runs.values()) countIn(board, run);
      }
      // Copies of a swarm that did not start yet are removed again.
      await opening;
      await Promise.all([...ready].map(({ saving }) => saving));
    },
  };
};
