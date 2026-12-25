import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { CanUseTool, HookCallback } from '@anthropic-ai/claude-agent-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAgents } from '../agents/createAgents';
import { createAsks } from '../chats/createAsks';

import { createBoards } from './createBoards';
import { createFakeClaude, later, type Session } from './createFakeClaude';
import { newTicket } from './flow';
import { listNews, type WholeBoard } from './listNews';
import { readTickets } from './readTickets';
import { type SavedTicket, savedBoardSchema } from './savedBoard';
import { wireUp } from './upgradeFlow';

import type { BoardSchema, FileChangeSchema, FlowSchema } from '~shared/board';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS } from '~shared/steps';

const TEAM = [
  { agent: 'translator', step: 'spec' },
  { agent: 'project-manager', step: 'todo' },
  { agent: 'backend', step: 'doing' },
  { agent: 'frontend', step: 'doing' },
  { agent: 'reviewer', step: 'review' },
];
const wireTeam = (...names: string[]) => ({
  routes: [
    wireUp(
      TEAM.filter(({ agent }) => names.includes(agent)),
      USUAL_STEPS,
      { askAfter: [], rounds: 2 }
    ),
  ],
});
const FLOW: FlowSchema = {
  steps: USUAL_STEPS,
  ...wireTeam(...TEAM.map(({ agent }) => agent)),
  mascots: {},
  mostRuns: 10,
  mostTokens: 1_000_000,
  atOnce: 3,
  pauseAt: 80,
  bring: ['.env'],
};
const SPEC = { title: 'File', spec: 'Spec', checks: ['Works'], message: 'Go.' };
const part = (agent: string, files: string[] = []) => ({
  title: agent,
  next: `doing/${agent}`,
  brief: '',
  checks: [],
  after: [],
  files,
  message: 'Yours.',
});
const SPLIT = {
  tickets: [part('backend'), part('frontend')],
  commit: 'feat: add the file',
};
const BUILT = { done: true, message: 'Built.' };
const GOOD = { passed: true, checks: [true], message: 'Good.' };

const CHANGE = { path: 'a.ts', kind: 'changed', patch: 'a' } as const;

const SOON = { interval: 5, timeout: 3000 };
const until = <T>(read: () => T | undefined | false) =>
  vi.waitFor(() => {
    const value = read();
    if (!value) throw new Error('not yet');
    return value;
  }, SOON);

describe('createBoards', () => {
  let root: string;
  let project: string;
  let fake: ReturnType<typeof createFakeClaude>;
  let flow: FlowSchema;
  let boards: ReturnType<typeof createBoards>;
  let asks: ReturnType<typeof createAsks>;
  let shown: BoardSchema | undefined;
  let changes: [WholeBoard | null, WholeBoard][];
  let conflicts: string[];
  const copies = {
    canCopy: vi.fn(async () => true),
    reserve: vi.fn(async (_: string, atLeast: number) => atLeast),
    open: vi.fn(async () => ({ root: project, copy: root, folder: root })),
    listChanges: vi.fn(async (): Promise<FileChangeSchema[]> => []),
    merge: vi.fn(async () => ({ conflicts })),
    remove: vi.fn(async () => undefined),
    listLeftOut: vi.fn(async () => []),
  };

  const start = () => {
    fake = createFakeClaude();
    asks = createAsks();
    const agents = createAgents(join(root, 'user'));
    boards = createBoards({
      folder: join(root, 'boards'),
      claude: fake.claude,
      asks,
      agents,
      setup: { readFlow: async () => flow },
      copies,
      findChatEnd: async (id) => (id ? 1 : 0),
      checkFolder: async (path) => {
        if (path !== project) throw new Error('not trusted');
      },
      emit: (board, now, before) => {
        shown = board;
        changes.push([before, now]);
      },
    });
    return agents;
  };
  const findShown = () =>
    shown?.steps.flatMap(({ tickets }) => tickets).find(({ id }) => id === 1);
  const at = (name: string, nth = 0) =>
    until(() => fake.sessions.filter((each) => each.name === name)[nth]);
  const reviewing = (ticket: number) =>
    until(() =>
      fake.sessions.find(
        ({ name, pushed }) =>
          name === 'reviewer' && pushed[0]?.includes(`<ticket>\n${ticket}. `)
      )
    );
  const look = async () =>
    (await readTickets(boards, project)).map(({ id, step, state, need }) =>
      [id, step, need ?? state].join(' ')
    );
  const settled = (expected: string[]) =>
    vi.waitFor(async () => expect(await look()).toEqual(expected), SOON);
  const say = async () =>
    (await boards.read(project)).said.map(
      ({ from, to, text }) => `${from} > ${to}: ${text}`
    );
  const startBuilding = async () => {
    await boards.create({ project, text: 'A file please' });
    (await at('translator')).hand(SPEC);
    (await at('project-manager')).hand(SPLIT);
    return [await at('backend'), await at('frontend')] as const;
  };

  const startOne = async () => {
    await boards.create({ project, text: 'One' });
    return at('translator');
  };

  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'office-board-'));
    project = join(root, 'shop');
    mkdirSync(project);
    conflicts = [];
    changes = [];
    flow = { ...FLOW };
    const agents = start();
    await agents.startTeam(project);
    vi.clearAllMocks();
    copies.listChanges.mockResolvedValue([CHANGE]);
    copies.canCopy.mockResolvedValue(true);
  });
  afterEach(async () => {
    await boards.closeAll();
    rmSync(root, { recursive: true, force: true });
  });

  it('sends what the board was before with every change', async () => {
    await startOne();
    await until(() => changes[0]);
    expect(changes[0]?.[0]?.tickets).toEqual([]);
    expect(changes[0]?.[1].tickets).toHaveLength(1);
    await boards.stop({ project, ticket: 1 });
    await until(() => findShown()?.need === 'stuck');
    expect(changes.at(-1)?.[0]).toBe(changes.at(-2)?.[1]);
  });

  it('takes a request from your words to a merge', async () => {
    writeFileSync(join(project, 'CLAUDE.md'), 'Rules');
    expect(await boards.create({ project, text: 'A file please' })).toEqual({
      ticket: 1,
    });
    const translator = await at('translator');
    expect(translator.options).toMatchObject({
      cwd: root,
      agent: 'translator',
      model: 'haiku',
      permissionMode: 'auto',
      agents: {
        translator: {
          tools: [
            'Read',
            'Grep',
            'Glob',
            'AskUserQuestion',
            'mcp__office__send_message',
          ],
        },
      },
    });
    expect(copies.open).toHaveBeenCalledWith(project, 1, ['.env']);
    await until(() => translator.pushed.length);
    expect(translator.pushed[0]).toContain('A file please');
    expect(translator.pushed[0]).toContain(join(project, 'CLAUDE.md'));
    translator.hand(SPEC);
    (await at('project-manager')).hand(SPLIT);
    const backend = await at('backend');
    expect(translator.isClosed).toBe(true);
    backend.send({
      type: 'assistant',
      message: {
        content: [
          {
            type: 'tool_use',
            id: 'x',
            name: 'Edit',
            input: { file_path: join(root, 'a.ts') },
          },
        ],
      },
    });
    await until(() => findShown()?.act === 'Edit a.ts');
    backend.hand(BUILT);
    (await at('frontend')).hand(BUILT);
    const reviewer = await reviewing(1);
    expect(reviewer.pushed[0]).toContain('Backend says: Built.');
    reviewer.hand(GOOD);
    (await reviewing(2)).hand(GOOD);
    await settled(['1 review merge', '2 review ready']);
    expect(copies.merge).not.toHaveBeenCalled();
    await boards.merge({ project, ticket: 2 });
    expect(copies.merge).toHaveBeenCalledWith(project, 1, 'feat: add the file');
    expect(copies.remove).toHaveBeenCalledWith(project, 1);
    await settled(['1 done done', '2 done done']);
    expect((await say()).at(-1)).toBe('you > null: You merged 1 and 2.');
    expect(boards.findMood()).toBe('quiet');
    await expect(boards.merge({ project, ticket: 1 })).rejects.toThrow('ready');
    await expect(
      boards.message({ project, ticket: 1, text: 'more' })
    ).rejects.toThrow('done');
  });

  it('uses the model and effort of the ticket for every agent on it', async () => {
    const how = { model: 'opus', effort: 'max' } as const;
    await boards.create({ project, text: 'A file please', ...how });
    const translator = await at('translator');
    expect(translator.options).toMatchObject(how);
    translator.hand(SPEC);
    const manager = await at('project-manager');
    expect(manager.options).toMatchObject(how);
    manager.hand(SPLIT);
    const backend = await at('backend');
    const frontend = await at('frontend');
    expect(backend.options).toMatchObject(how);
    expect(frontend.options).toMatchObject(how);
    backend.hand(BUILT);
    frontend.hand(BUILT);
    expect((await reviewing(1)).options).toMatchObject(how);
    const tickets = await readTickets(boards, project);
    expect(tickets).toMatchObject([how, how]);
  });

  it('leaves to each agent what you did not choose', async () => {
    flow = { ...flow, atOnce: 1 };
    await boards.create({ project, text: 'One', model: 'opus', effort: null });
    const translator = await at('translator');
    expect(translator.options.model).toBe('opus');
    expect(translator.options.effort).toBeUndefined();
    translator.hand(SPEC);
    const manager = await at('project-manager');
    expect(manager.options).toMatchObject({ model: 'opus', effort: 'medium' });
  });

  it('opens a board from before tickets had a model', async () => {
    await startOne();
    await boards.closeAll();
    const [name = ''] = readdirSync(join(root, 'boards'));
    const file = join(root, 'boards', name);
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    for (const ticket of saved.tickets) {
      delete ticket.model;
      delete ticket.effort;
    }
    writeFileSync(file, JSON.stringify(saved));
    start();
    await boards.pause({ project, paused: false });
    const [ticket] = await readTickets(boards, project);
    expect(ticket).toMatchObject({ model: null, effort: null });
    expect((await at('translator')).options.model).toBe('haiku');
  });

  it('starts no more agents at once than you want', async () => {
    flow = { ...flow, atOnce: 1 };
    await boards.create({ project, text: 'One' });
    await boards.create({ project, text: 'Two' });
    (await at('translator')).hand(SPEC);
    const manager = await at('project-manager');
    await later();
    expect(fake.sessions).toHaveLength(2);
    manager.hand(SPLIT);
    await at('backend');
    await later();
    expect(fake.sessions).toHaveLength(3);
  });

  it('gives one agent several tickets, but not more than you want', async () => {
    flow = {
      ...flow,
      atOnce: 2,
      ...wireTeam('backend'),
    };
    for (const text of ['One', 'Two', 'Three']) {
      await boards.create({ project, text });
    }
    const first = await at('backend');
    await at('backend', 1);
    await later();
    expect(await look()).toEqual([
      '1 doing working',
      '2 doing working',
      '3 doing waiting',
    ]);
    expect(await boards.list()).toEqual([{ project, working: 2, yours: 0 }]);
    first.hand(BUILT);
    await at('backend', 2);
    expect(await boards.list()).toMatchObject([{ working: 2 }]);
  });

  it('gives a builder the reason when review sends it back', async () => {
    const [backend, frontend] = await startBuilding();
    backend.hand(BUILT);
    frontend.hand(BUILT);
    const no = { passed: false, checks: [false], message: 'It crashes.' };
    (await reviewing(1)).hand(no);
    (await reviewing(2)).hand(GOOD);
    const again = await at('backend', 1);
    expect(again.options.resume).toBe(backend.options.sessionId);
    await until(() => again.pushed.length);
    expect(again.pushed[0]).toMatch(/^Reviewer sent it back: It crashes\./);
    const tickets = await readTickets(boards, project);
    again.read();
    await later();
    await boards.stop({ project, ticket: 1 });
    await boards.retry({ project, ticket: 1 });
    const third = await at('backend', 2);
    await until(() => third.pushed.length);
    expect(third.pushed[0]).toContain('Go on where you stopped');
    expect(tickets[0]).toMatchObject({
      rounds: 1,
      checks: [{ state: 'failed' }],
      runs: expect.objectContaining({ length: 4 }),
    });
  });

  it('passes on what you say to an agent that is working', async () => {
    const [backend] = await startBuilding();
    await boards.message({ project, ticket: 1, text: 'Make it fast' });
    await until(() => backend.pushed.length === 2);
    expect(backend.pushed[1]).toBe('The user says: Make it fast');
    const tickets = await readTickets(boards, project);
    expect(tickets[0]?.brief).toBe('The user added: Make it fast');
    backend.send({ type: 'result', subtype: 'success', result: '' });
    await later();
    expect(await look()).toEqual(['1 doing working', '2 doing working']);
    backend.hand(BUILT);
    await settled(['1 review waiting', '2 doing working']);
  });

  it('passes on what you say before an agent is ready', async () => {
    let go = () => {};
    fake.checkPlan = () =>
      new Promise<void>((resolve) => {
        go = resolve;
      });
    const { ticket } = await boards.create({ project, text: 'One' });
    await boards.message({ project, ticket, text: 'Only this year' });
    const translator = await at('translator');
    await boards.message({ project, ticket, text: 'And short' });
    expect(translator.pushed).toHaveLength(0);
    go();
    await until(() => translator.pushed.length);
    await later();
    expect(translator.pushed).toHaveLength(1);
    expect(translator.pushed[0]).toMatch(
      /<note>\nThe user says: Only this year\n<\/note>\n\nThe user says: And short$/
    );
    fake.checkPlan = async () => {};
    translator.read();
    await later();
    await boards.stop({ project, ticket });
    await boards.retry({ project, ticket });
    const again = await at('translator', 1);
    await until(() => again.pushed.length);
    expect(again.pushed[0]).toBe('Go on where you stopped, then hand over.');
  });

  it('lets agents talk to each other, but not without end', async () => {
    const [backend, frontend] = await startBuilding();
    await until(() => backend.pushed.length && frontend.pushed.length);
    const { office } = frontend.options.mcpServers as unknown as Record<
      string,
      { instance: { _registeredTools: Record<string, { handler: unknown }> } }
    >;
    const send = office?.instance._registeredTools.send_message
      ?.handler as unknown as (
      words: { to: string; text: string },
      more: unknown
    ) => Promise<{ content: { text: string }[] }>;
    const tellIt = async (to: string) =>
      (await send({ to, text: 'Which name?' }, {})).content[0]?.text;
    expect(await tellIt('Backend')).toContain('Delivered');
    expect(backend.pushed[1]).toBe('Frontend says to you: Which name?');
    expect(await say()).toContain('frontend > backend: Which name?');
    expect(await tellIt('reviewer')).toContain('not working');
    expect(await tellIt('user')).toContain('user can read it');
    for (let i = 0; i < 9; i += 1) await tellIt('backend');
    expect(await tellIt('backend')).toContain('enough messages');
  });

  it('keeps agents in their copy', async () => {
    const [backend] = await startBuilding();
    const guard = backend.options.hooks?.PreToolUse?.[0]
      ?.hooks[0] as HookCallback;
    const input = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'git push' },
      cwd: root,
    } as Parameters<HookCallback>[0];
    const signal = new AbortController().signal;
    expect(await guard(input, undefined, { signal })).toMatchObject({
      hookSpecificOutput: { permissionDecision: 'deny' },
    });
  });

  it('shows what an agent asks you, and passes on your answer', async () => {
    const [backend] = await startBuilding();
    const ask = backend.options.canUseTool as CanUseTool;
    const answered = ask('Bash', { command: 'npm i x' }, {
      signal: new AbortController().signal,
      toolUseID: 'x',
    } as Parameters<CanUseTool>[2]);
    const [waiting] = await until(() =>
      shown?.asks.length ? shown.asks : undefined
    );
    expect(waiting).toMatchObject({ ticket: 1, agent: 'backend' });
    expect(boards.findMood()).toBe('asking');
    expect(await boards.list()).toEqual([{ project, working: 2, yours: 1 }]);
    asks.answer({ askId: waiting?.ask.id ?? '', choice: 'once' });
    expect(await answered).toMatchObject({ behavior: 'allow' });
    await until(() => shown?.asks.length === 0);
  });

  it('stops one agent, and goes on where it was', async () => {
    const [backend] = await startBuilding();
    await boards.stop({ project, ticket: 1 });
    expect((await readTickets(boards, project))[0]).toMatchObject({
      need: 'stuck',
      problem: 'You stopped it.',
    });
    expect(backend.isClosed).toBe(true);
    await boards.retry({ project, ticket: 1 });
    const again = await at('backend', 1);
    await until(() => again.pushed.length);
    expect(again.pushed[0]).toContain('Go on where you stopped');
  });

  it('says why an agent failed', async () => {
    const [backend] = await startBuilding();
    backend.send(new Error('exited with code 1'));
    await settled(['1 doing stuck', '2 doing working']);
    const tickets = await readTickets(boards, project);
    expect(tickets[0]?.problem).toBe('exited with code 1');
  });

  it('pauses everybody and resumes', async () => {
    await startBuilding();
    await boards.pause({ project, paused: true });
    expect(await look()).toEqual(['1 doing waiting', '2 doing waiting']);
    await later();
    expect(fake.sessions).toHaveLength(4);
    await boards.pause({ project, paused: false });
    await at('backend', 1);
    await at('frontend', 1);
  });

  it('rests when too much of the limit is used', async () => {
    await boards.create({ project, text: 'One' });
    const translator = await at('translator');
    const until_ = Math.round(Date.now() / 1000) + 3600;
    translator.send({
      type: 'rate_limit_event',
      rate_limit_info: {
        status: 'allowed_warning',
        rateLimitType: 'five_hour',
        utilization: 0.84,
        resetsAt: until_,
      },
    });
    translator.hand(SPEC);
    await settled(['1 todo waiting']);
    await later();
    expect(fake.sessions).toHaveLength(1);
    expect((await boards.read(project)).limit).toEqual({
      used: 84,
      until: until_ * 1000,
      state: 'resting',
    });
    flow = { ...flow, pauseAt: 90 };
    await boards.refresh(project);
    await at('project-manager');
  });

  const spend = (utilization: number) => {
    const resets_at = new Date(Date.now() + 3_600_000).toISOString();
    const usage = vi.fn(async () => ({
      rate_limits: { five_hour: { utilization, resets_at } },
    }));
    fake.usage = usage;
    return usage;
  };

  it('knows your limit before any agent has worked', async () => {
    const usage = spend(86);
    await boards.read(project);
    await until(() => shown?.limit?.state === 'resting');
    await boards.create({ project, text: 'One' });
    await later();
    expect(fake.sessions).toHaveLength(0);
    await boards.read(project);
    expect(usage).toHaveBeenCalledOnce();
  });

  it('goes on past your level when you say so', async () => {
    spend(86);
    await boards.read(project);
    await until(() => shown?.limit);
    await boards.create({ project, text: 'One' });
    await boards.goPast(project);
    await at('translator');
    expect((await boards.read(project)).limit?.state).toBe('past');
  });

  it('starts by itself when the limit starts over, at the normal level', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      spend(86);
      await boards.read(project);
      await until(() => shown?.limit);
      await boards.goPast(project);
      flow = { ...flow, atOnce: 1 };
      await boards.create({ project, text: 'One' });
      await boards.create({ project, text: 'Two' });
      await at('translator');
      spend(100);
      await vi.advanceTimersByTimeAsync(6 * 60_000);
      await boards.read(project);
      await until(() => shown?.limit?.state === 'full');
      (await at('translator')).hand(SPEC);
      await settled(['1 todo waiting', '2 spec waiting']);
      expect(fake.sessions).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(3_606_000);
      await until(() => fake.sessions.length === 2);
      spend(86);
      await boards.read(project);
      await until(() => shown?.limit?.state === 'resting');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not go on when all is used', async () => {
    spend(100);
    await boards.read(project);
    await until(() => shown?.limit?.state === 'full');
    await boards.create({ project, text: 'One' });
    await boards.goPast(project);
    await later();
    expect(fake.sessions).toHaveLength(0);
  });

  it('trusts an agent over an older answer about the usage', async () => {
    let answer = (_: unknown) => {};
    fake.usage = () =>
      new Promise((resolve) => {
        answer = resolve;
      });
    await boards.read(project);
    await boards.create({ project, text: 'One' });
    const resetsAt = Math.round(Date.now() / 1000) + 3600;
    const rate_limit_info = { status: 'rejected', resetsAt };
    (await at('translator')).send({
      type: 'rate_limit_event',
      rate_limit_info,
    });
    await until(() => shown?.limit?.state === 'full');
    const resets_at = new Date(resetsAt * 1000).toISOString();
    answer({ rate_limits: { five_hour: { utilization: 60, resets_at } } });
    await later();
    expect((await boards.read(project)).limit?.state).toBe('full');
  });

  it('still opens the board when the usage cannot be read', async () => {
    const told = vi.spyOn(console, 'error').mockReturnValue();
    fake.usage = async () => {
      throw new Error('offline');
    };
    expect((await boards.read(project)).limit).toBeNull();
    await until(() => told.mock.calls.length);
    told.mockRestore();
  });

  it('waits when the limit cuts an agent off', async () => {
    await boards.create({ project, text: 'One' });
    const translator = await at('translator');
    const resetsAt = Math.round(Date.now() / 1000) + 3600;
    const rate_limit_info = { status: 'rejected', resetsAt };
    translator.send({ type: 'rate_limit_event', rate_limit_info });
    const result = 'You hit your limit';
    const subtype = 'success';
    translator.send({ type: 'result', subtype, is_error: true, result });
    await settled(['1 spec waiting']);
  });

  it('throws a request away, also while agents work on it', async () => {
    const [backend, frontend] = await startBuilding();
    await boards.discard({ project, ticket: 2 });
    expect(backend.isClosed && frontend.isClosed).toBe(true);
    expect(copies.remove).toHaveBeenCalledWith(project, 1);
    expect(await look()).toEqual([]);
    expect(await boards.create({ project, text: 'New' })).toEqual({
      ticket: 3,
    });
  });

  it('sends a request back when your folder clashes with it', async () => {
    flow = { ...flow, ...wireTeam('backend') };
    await boards.create({ project, text: 'Quick fix' });
    (await at('backend')).hand(BUILT);
    await settled(['1 doing merge']);
    conflicts = ['a.ts'];
    await boards.merge({ project, ticket: 1 });
    const again = await at('backend', 1);
    await until(() => again.pushed.length);
    expect(again.pushed[0]).toContain('conflict marks');
    expect(copies.remove).not.toHaveBeenCalled();
    conflicts = [];
    again.hand(BUILT);
    await settled(['1 doing merge']);
    await boards.merge({ project, ticket: 1 });
    expect(copies.merge).toHaveBeenLastCalledWith(
      project,
      1,
      'feat: quick fix'
    );
  });

  it('works in your folder when there is nothing to copy from', async () => {
    copies.canCopy.mockResolvedValue(false);
    flow = { ...flow, ...wireTeam('backend') };
    await boards.create({ project, text: 'Quick fix' });
    const backend = await at('backend');
    expect(backend.options.cwd).toBe(project);
    backend.hand(BUILT);
    await settled(['1 done done']);
    expect((await say())[0]).toContain('change your files directly');
    expect(copies.open).not.toHaveBeenCalled();
  });

  it('is still there after the app was closed', async () => {
    const [backend] = await startBuilding();
    await boards.closeAll();
    start();
    expect(await boards.list()).toEqual([{ project, working: 0, yours: 0 }]);
    const board = await boards.read(project);
    expect(board.paused).toBe(true);
    expect(await look()).toEqual(['1 doing waiting', '2 doing waiting']);
    expect(board.said.at(-1)?.text).toContain('Resume to go on');
    expect(boards.isTicketChat(backend.options.sessionId ?? '')).toBe(true);
    await boards.pause({ project, paused: false });
    expect((await at('backend')).options.resume).toBe(
      backend.options.sessionId
    );
  });

  it('knows which files each ticket changes, also on an older board', async () => {
    (await startOne()).hand(SPEC);
    const { files: _, ...unknown } = part('frontend');
    const tickets = [part('backend', ['a.ts', 'b.ts']), unknown];
    (await at('project-manager')).hand({ ...SPLIT, tickets });
    await at('frontend');
    const list = async () =>
      (await readTickets(boards, project)).map(({ files }) => files);
    expect(await list()).toEqual([['a.ts', 'b.ts'], []]);
    await boards.closeAll();
    const [name = ''] = readdirSync(join(root, 'boards'));
    const file = join(root, 'boards', name);
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    for (const ticket of saved.tickets) delete ticket.files;
    writeFileSync(file, JSON.stringify(saved));
    start();
    expect(await list()).toEqual([[], []]);
  });

  it('keeps what an agent did not read when the app closes', async () => {
    const [backend, frontend] = await startBuilding();
    await until(() => backend.pushed.length && frontend.pushed.length);
    backend.read();
    await boards.message({ project, ticket: 1, text: 'In blue' });
    await until(() => backend.pushed.length === 2);
    await boards.closeAll();
    start();
    await boards.pause({ project, paused: false });
    const again = await at('backend');
    await until(() => again.pushed.length);
    expect(again.pushed[0]).toMatch(/^The user says: In blue\n\nYou were cut/);
    again.hand({ done: false, message: 'Which blue?' });
    await settled(['1 doing stuck', '2 doing working']);
    await boards.message({ project, ticket: 1, text: 'Light blue' });
    const last = await at('backend', 1);
    await until(() => last.pushed.length);
    expect(last.pushed[0]).toMatch(/^The user says: Light blue\n\nTake care/);
  });

  it('gives words that came too late to the next one', async () => {
    flow = {
      ...flow,
      ...wireTeam('backend', 'reviewer'),
    };
    await boards.create({ project, text: 'Quick fix' });
    (await at('backend')).hand(BUILT);
    const reviewer = await at('reviewer');
    await until(() => reviewer.pushed.length);
    reviewer.linger = 40;
    reviewer.hand(GOOD);
    await later();
    await boards.message({ project, ticket: 1, text: 'In blue' });
    expect(reviewer.pushed).toHaveLength(1);
    const again = await at('backend', 1);
    await until(() => again.pushed.length);
    expect(again.pushed[0]).toContain('The user says: In blue');
  });

  it('keeps its hands off a request while it is merged', async () => {
    flow = { ...flow, ...wireTeam('backend') };
    await boards.create({ project, text: 'Quick fix' });
    (await at('backend')).hand(BUILT);
    await settled(['1 doing merge']);
    let go = () => {};
    const slow = <T>(value: T) =>
      new Promise<T>((resolve) => {
        go = () => resolve(value);
      });
    copies.merge.mockImplementationOnce(() => slow({ conflicts: [] }));
    copies.remove.mockImplementationOnce(() => slow(undefined));
    const merging = boards.merge({ project, ticket: 1 });
    const tellIt = () =>
      boards.message({ project, ticket: 1, text: 'Wait, in blue' });
    await until(() => copies.merge.mock.calls.length);
    await expect(tellIt()).rejects.toThrow('being merged');
    const discarding = boards.discard({ project, ticket: 1 });
    await expect(discarding).rejects.toThrow('being merged');
    go();
    await until(() => copies.remove.mock.calls.length);
    await expect(tellIt()).rejects.toThrow('being merged');
    go();
    await merging;
    expect(await look()).toEqual(['1 done done']);
    await expect(tellIt()).rejects.toThrow('new request');
    expect(fake.sessions).toHaveLength(1);
  });

  it('starts nobody on a request that is thrown away', async () => {
    flow = { ...flow, atOnce: 1 };
    (await startOne()).hand(SPEC);
    (await at('project-manager')).hand(SPLIT);
    const backend = await at('backend');
    let fail = () => {};
    copies.remove.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = () => reject(new Error('still uses files'));
        })
    );
    const discarding = boards.discard({ project, ticket: 1 });
    await until(() => copies.remove.mock.calls.length);
    expect(backend.isClosed).toBe(true);
    const text = 'Never mind';
    await expect(boards.message({ project, ticket: 2, text })).rejects.toThrow(
      'thrown away'
    );
    await expect(boards.retry({ project, ticket: 1 })).rejects.toThrow('away');
    await later();
    expect(fake.sessions).toHaveLength(3);
    fail();
    await expect(discarding).rejects.toThrow('still uses');
    await later();
    expect(await look()).toEqual(['1 doing stuck', '2 doing stuck']);
    expect(fake.sessions).toHaveLength(3);
    await boards.discard({ project, ticket: 1 });
    expect(await look()).toEqual([]);
  });

  it('only merges when every ticket of a request passed', async () => {
    const [backend, frontend] = await startBuilding();
    backend.hand(BUILT);
    frontend.hand(BUILT);
    (await at('reviewer')).hand(GOOD);
    (await at('reviewer', 1)).hand(GOOD);
    await settled(['1 review merge', '2 review ready']);
    copies.remove.mockRejectedValueOnce(new Error('still uses files'));
    const discarding = boards.discard({ project, ticket: 2 });
    await expect(discarding).rejects.toThrow('still uses');
    expect(await look()).toEqual(['1 review merge', '2 review ready']);
    await boards.closeAll();
    const [name = ''] = readdirSync(join(root, 'boards'));
    const file = join(root, 'boards', name);
    const saved = readFileSync(file, 'utf8');
    writeFileSync(file, saved.replace('"ready"', '"waiting"'));
    start();
    await expect(boards.merge({ project, ticket: 1 })).rejects.toThrow(
      'not ready'
    );
    await boards.closeAll();
    writeFileSync(file, saved);
    start();
    await boards.message({ project, ticket: 2, text: 'In blue' });
    await settled(['1 review ready', '2 doing working']);
    expect(copies.merge).not.toHaveBeenCalled();
  });

  it('starts nothing by itself when the app opens', async () => {
    flow = { ...flow, atOnce: 1 };
    await startOne();
    await boards.create({ project, text: 'Two' });
    (await at('translator')).hand(SPEC);
    await settled(['1 todo working', '2 spec waiting']);
    await boards.closeAll();
    start();
    await boards.list();
    await later();
    expect(fake.sessions).toHaveLength(0);
    expect((await boards.read(project)).said.at(-1)?.text).toBe(
      'The app was closed before 1 and 2 got done. Resume to go on.'
    );
  });

  it('tells you when nobody is left to build', async () => {
    const translator = await startOne();
    flow = { ...flow, ...wireTeam() };
    await boards.refresh(project);
    translator.hand(SPEC);
    await settled(['1 spec stuck']);
    await expect(boards.create({ project, text: 'x' })).rejects.toThrow(
      'Nobody works on this route'
    );
    expect(copies.reserve).toHaveBeenCalledTimes(1);
  });

  const count = (session: Session, input_tokens: number, id = 'a') => {
    const usage = { input_tokens, output_tokens: 1 };
    session.send({ type: 'assistant', message: { id, usage, content: [] } });
  };

  it('stops a ticket that uses too many tokens, and goes on after your yes', async () => {
    flow = { ...flow, mostTokens: 100_000 };
    const translator = await startOne();
    count(translator, 60_000);
    await until(() => findShown()?.tokens === 60_001);
    count(translator, 60_000, 'b');
    await settled(['1 spec limit']);
    const [ticket] = await readTickets(boards, project);
    expect(ticket).toMatchObject({ tokens: 120_002, tokensFrom: 0 });
    expect(ticket?.problem).toContain('all the tokens');
    await boards.retry({ project, ticket: 1 });
    const again = await at('translator', 1);
    expect(again.options.resume).toBe(translator.options.sessionId);
    count(again, 60_000);
    await until(() => findShown()?.tokens === 180_003);
    expect((await readTickets(boards, project))[0]).toMatchObject({
      ...{ state: 'working', runCount: 1, tokensFrom: 120_002 },
    });
    await boards.closeAll();
    start();
    expect((await readTickets(boards, project))[0]?.tokens).toBe(180_003);
  });

  it('gives one agent run no more turns than its file or the app says', async () => {
    const translator = await startOne();
    expect(translator.options.maxTurns).toBe(60);
    translator.send({ type: 'result', subtype: 'error_max_turns', errors: [] });
    await settled(['1 spec limit']);
    const [ticket] = await readTickets(boards, project);
    expect(ticket?.problem).toContain('60 turns');
  });

  const no = { passed: false, checks: [], message: 'It crashes.' };
  const use = async (session: Session, tool_name: string) => {
    const guard = session.options.hooks?.PreToolUse?.[0]
      ?.hooks[0] as HookCallback;
    const input = { hook_event_name: 'PreToolUse', tool_name, cwd: root };
    const { signal } = new AbortController();
    return guard(
      { ...input, tool_input: { file_path: join(root, 'a.ts') } } as never,
      undefined,
      { signal }
    );
  };

  it('stops when work comes back unchanged', async () => {
    flow = { ...flow, ...wireTeam('backend', 'reviewer') };
    await boards.create({ project, text: 'Quick fix' });
    (await at('backend')).hand(BUILT);
    (await at('reviewer')).hand(no);
    const second = await at('backend', 1);
    await use(second, 'Edit');
    copies.listChanges.mockResolvedValue([{ ...CHANGE, patch: 'b' }]);
    second.hand(BUILT);
    (await at('reviewer', 1)).hand(no);
    const third = await at('backend', 2);
    await use(third, 'Edit');
    third.hand(BUILT);
    await settled(['1 doing limit']);
    const [ticket] = await readTickets(boards, project);
    expect(ticket?.problem).toContain('Nothing changed');
    await boards.retry({ project, ticket: 1 });
    await at('reviewer', 2);
  });

  it('notices that also after a pause', async () => {
    flow = { ...flow, ...wireTeam('backend', 'reviewer') };
    await boards.create({ project, text: 'Quick fix' });
    (await at('backend')).hand(BUILT);
    (await at('reviewer')).hand(no);
    await use(await at('backend', 1), 'Edit');
    await boards.pause({ project, paused: true });
    await boards.pause({ project, paused: false });
    (await at('backend', 2)).hand(BUILT);
    await settled(['1 doing limit']);
  });

  it.each([
    ['stop', '1 doing stuck'],
    ['pause', '1 doing waiting'],
    ['throw away', undefined],
  ])('does not start an agent after you said %s', async (what, expected) => {
    flow = { ...flow, ...wireTeam('backend', 'reviewer') };
    await boards.create({ project, text: 'Quick fix' });
    (await at('backend')).hand(BUILT);
    const looked = copies.listChanges.mock.calls.length;
    let go = () => {};
    copies.listChanges.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          go = () => resolve([CHANGE]);
        })
    );
    (await at('reviewer')).hand(no);
    await until(() => copies.listChanges.mock.calls.length > looked);
    const ended =
      what === 'stop'
        ? boards.stop({ project, ticket: 1 })
        : what === 'pause'
          ? boards.pause({ project, paused: true })
          : boards.discard({ project, ticket: 1 });
    await later();
    go();
    await ended;
    expect(fake.sessions).toHaveLength(2);
    expect(await look()).toEqual(expected ? [expected] : []);
  });

  it('notices in your own folder that nothing was even tried', async () => {
    copies.canCopy.mockResolvedValue(false);
    flow = { ...flow, ...wireTeam('backend', 'reviewer') };
    await boards.create({ project, text: 'Quick fix' });
    (await at('backend')).hand(BUILT);
    (await at('reviewer')).hand(no);
    const second = await at('backend', 1);
    await use(second, 'Read');
    second.hand(BUILT);
    await settled(['1 doing limit']);
  });

  it('answers a question without a merge', async () => {
    const question = draftRoute('question', flow);
    flow = { ...flow, routes: [...flow.routes, question] };
    copies.listChanges.mockResolvedValue([]);
    await boards.create({ project, text: 'Why?', route: 'question' });
    const translator = await at('translator');
    await until(() => translator.pushed.length);
    expect(translator.pushed[0]).toContain('look up what you need');
    translator.hand({ done: true, message: 'Because.' });
    await settled(['1 done done']);
    expect((await say()).at(-1)).toBe('translator > you: Because.');
    await until(() => copies.remove.mock.calls.length);
    expect(copies.merge).not.toHaveBeenCalled();
  });

  it('lets the first agent pick the route', async () => {
    const quick = draftRoute('quick', flow);
    flow = { ...flow, routes: [...flow.routes, quick] };
    const translator = await startOne();
    await until(() => translator.pushed.length);
    expect(translator.pushed[0]).toContain('`quick-fix: doing/frontend`');
    translator.hand({ ...SPEC, next: 'quick-fix: doing/frontend' });
    await at('frontend');
    expect((await readTickets(boards, project))[0]?.route).toBe('quick-fix');
  });

  it('lets only the commit step commit, in your own folder', async () => {
    copies.canCopy.mockResolvedValue(false);
    const steps: FlowSchema['steps'] = [
      ...USUAL_STEPS,
      { id: 'commit', name: 'Commit', kind: 'commit', share: 'split' },
    ];
    const team = [
      { agent: 'backend', step: 'doing' },
      { agent: 'reviewer', step: 'commit' },
    ];
    flow = { ...flow, steps, routes: [wireUp(team, steps)] };
    await boards.create({ project, text: 'Quick fix' });
    const git = async (session: Session, command: string) => {
      const guard = session.options.hooks?.PreToolUse?.[0]
        ?.hooks[0] as HookCallback;
      const answer = await guard(
        {
          hook_event_name: 'PreToolUse',
          ...{ tool_name: 'Bash', tool_input: { command }, cwd: project },
        } as never,
        undefined,
        { signal: new AbortController().signal }
      );
      return 'hookSpecificOutput' in answer ? 'no' : 'yes';
    };
    const backend = await at('backend');
    expect(await git(backend, 'git commit -m "a"')).toBe('no');
    backend.hand(BUILT);
    await settled(['1 doing go']);
    expect(fake.sessions).toHaveLength(1);
    await boards.pass({ project, ticket: 1 });
    const last = await at('reviewer');
    expect(await git(last, 'git add a.ts && git commit -m "a"')).toBe('yes');
    expect(await git(last, 'git push')).toBe('no');
    last.hand({ done: true, message: 'Committed.', commit: 'fix: a' });
    await settled(['1 done done']);
  });

  it('says so when the one who commits may not run commands', async () => {
    copies.canCopy.mockResolvedValue(false);
    const steps: FlowSchema['steps'] = [
      { id: 'commit', name: 'Commit', kind: 'commit', share: 'split' },
    ];
    const team = [{ agent: 'translator', step: 'commit' }];
    flow = { ...flow, steps, routes: [wireUp(team, steps)] };
    await boards.create({ project, text: 'Commit it' });
    await settled(['1 commit stuck']);
    const [ticket] = await readTickets(boards, project);
    expect(ticket?.problem).toContain('may not run commands');
    expect(fake.sessions).toHaveLength(0);
  });

  const fill = async (tickets: SavedTicket[]) => {
    await boards.pause({ project, paused: true });
    await boards.closeAll();
    const [name = ''] = readdirSync(join(root, 'boards'));
    const file = join(root, 'boards', name);
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    const nextId = tickets.length + 1;
    writeFileSync(file, JSON.stringify({ ...saved, nextId, tickets }));
    start();
    return () => savedBoardSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  };
  const make = (count: number, part: (id: number) => Partial<SavedTicket>) =>
    Array.from({ length: count }, (_, i) =>
      newTicket(i + 1, `Wish ${i + 1}`, {
        ...{ route: '', step: 'doing', changedAt: i + 1 },
        ...part(i + 1),
      })
    );

  it('sends a page of each step, and keeps every ticket of 1,000', async () => {
    const places = [...USUAL_STEPS.map(({ id }) => id), 'done'];
    const all = make(1000, (id) => {
      const step = places[id % places.length] ?? '';
      return { step, state: step === 'done' ? 'done' : 'ready' };
    });
    const readSaved = await fill(all);
    const { steps } = await boards.read(project);
    expect(
      steps.map(({ id, count, more, tickets }) => [
        ...[id, count, more, tickets.length],
      ])
    ).toEqual([
      ...USUAL_STEPS.map(({ id }) => [id, 200, true, 20]),
      ['done', 200, true, 0],
    ]);
    const found = await readTickets(boards, project);
    expect(found.map(({ id }) => id)).toEqual(all.map(({ id }) => id));

    await boards.message({ project, ticket: 2, text: 'In blue' });
    expect((await boards.read(project)).steps[2]?.tickets[0]?.id).toBe(2);
    // Windows refuses to save a file while somebody reads it.
    await boards.closeAll();
    const { tickets } = readSaved();
    expect(tickets).toHaveLength(1000);
    expect(tickets[1]?.state).toBe('waiting');
    expect(tickets[1]?.changedAt).toBeGreaterThan(1000);
    expect(tickets[2]).toEqual(all[2]);
  });

  it('finds a ticket behind the first page, and tells what happens to it', async () => {
    const checks = [{ text: 'Works', state: 'open' as const }];
    const ahead = Date.now() + 3_600_000;
    await fill(
      make(30, (id) =>
        id === 1
          ? { brief: 'Do it', checks, route: 'feature' }
          : { state: 'yours', need: 'go', changedAt: ahead }
      )
    );
    flow = { ...flow, ...wireTeam('backend') };
    await boards.pause({ project, paused: false });
    const ask = (await at('backend')).options.canUseTool as CanUseTool;
    ask('Bash', { command: 'npm i x' }, {
      signal: new AbortController().signal,
      toolUseID: 'x',
    } as Parameters<CanUseTool>[2]).catch(() => {});
    await until(() => shown?.asks.length);
    expect(findShown()).toBeUndefined();
    expect(await boards.readTicket({ project, ticket: 1 })).toMatchObject({
      ...{ id: 1, state: 'working', brief: 'Do it', checks },
      runs: [{ agent: 'backend', step: 'doing' }],
      asks: [{ ticket: 1, agent: 'backend' }],
    });
    expect((await boards.readTicket({ project, ticket: 2 }))?.asks).toEqual([]);
    expect(await boards.readTicket({ project, ticket: 99 })).toBeNull();

    await boards.stop({ project, ticket: 1 });
    await until(() => shown?.asks.length === 0);
    expect(findShown()).toBeUndefined();
    const news = changes.flatMap(([before, now]) => listNews(before, now));
    expect(news.map(({ title }) => title)).toEqual([
      'Ticket 1 needs you',
      'Ticket 1 needs you',
    ]);
    expect(news.at(-1)?.body).toBe('Wish 1\nYou stopped it.');
  });

  it('only opens folders you trust', async () => {
    await expect(boards.read(root)).rejects.toThrow('not trusted');
  });
});
