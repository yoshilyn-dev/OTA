import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { HookCallback } from '@anthropic-ai/claude-agent-sdk';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { createAgents } from '../agents/createAgents';
import { createAsks } from '../chats/createAsks';
import { createChats } from '../chats/createChats';
import { createCopies } from '../copies/createCopies';
import { runGit } from '../runGit';

import { createBoards } from './createBoards';
import { createFakeClaude, later, type Session } from './createFakeClaude';
import { readTickets } from './readTickets';
import { wireUp } from './upgradeFlow';

import type { FlowSchema } from '~shared/board';
import { requestSchemas } from '~shared/contract';
import { USUAL_STEPS } from '~shared/steps';

const TEAM = [
  { agent: 'translator', step: 'spec' },
  { agent: 'project-manager', step: 'todo' },
  { agent: 'backend', step: 'doing' },
  { agent: 'frontend', step: 'doing' },
  { agent: 'reviewer', step: 'review' },
];
const wireTeam = (...names: string[]) =>
  wireUp(
    TEAM.filter(({ agent }) => names.includes(agent)),
    USUAL_STEPS,
    { askAfter: [] }
  );
const FLOW: FlowSchema = {
  steps: USUAL_STEPS,
  routes: [wireTeam(...TEAM.map(({ agent }) => agent))],
  mascots: {},
  mostRuns: 10,
  mostTokens: 1_000_000,
  atOnce: 5,
  pauseAt: 80,
  bring: [],
};
const GOOD = { passed: true, checks: [], message: 'Good.' };
const SOON = { interval: 10, timeout: 20_000 };
const NOTHING = { worktrees: 0, branches: '' };

const roots: string[] = [];
const opened: ReturnType<typeof createBoards>[] = [];

const start = async () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'office-swarm-')));
  const project = join(root, 'shop');
  const user = join(root, 'user');
  roots.push(root);
  mkdirSync(project);
  const git = (...args: string[]) => runGit(project, ...args);
  await git('init', '--quiet', '-b', 'main');
  await git('config', 'user.name', 'Test');
  await git('config', 'user.email', 'test@example.com');
  await git('config', 'core.autocrlf', 'false');
  await createAgents(user).startTeam(project);
  writeFileSync(join(project, 'a.ts'), 'yours\n');
  await git('add', '.');
  await git('commit', '--quiet', '-m', 'chore: start');

  const open = () => {
    const fake = createFakeClaude();
    const copies = createCopies();
    const boards = createBoards({
      folder: join(root, 'boards'),
      claude: fake.claude,
      asks: createAsks(),
      agents: createAgents(user),
      setup: { readFlow: async () => app.flow },
      copies,
      findChatEnd: async () => 1,
      checkFolder: async () => {},
      emit: () => {},
    });
    opened.push(boards);
    return { fake, copies, boards };
  };
  const app = { flow: FLOW, ...open() };
  const reopen = async () => {
    await app.boards.closeAll();
    Object.assign(app, open());
  };
  const readFile = (...path: string[]) =>
    readFileSync(join(project, ...path), 'utf8').trim();
  const toCopy = (id: number) =>
    join(project, '.claude/worktrees', `office-${id}`);
  const count = async () => ({
    worktrees: (await git('worktree', 'list')).split('\n').length - 1,
    branches: await git(
      'for-each-ref',
      '--format=%(refname:short)',
      'refs/heads/office/'
    ),
  });
  /** The way it comes in from the window. */
  const ask = async (part: Record<string, unknown>) =>
    app.boards.startSwarm(
      requestSchemas.startSwarm.parse({ project, ...part })
    );
  const look = async () =>
    (await readTickets(app.boards, project)).map(({ id, step, state, need }) =>
      [id, step, need ?? state].join(' ')
    );
  const settled = (expected: string[]) =>
    vi.waitFor(async () => expect(await look()).toEqual(expected), SOON);
  const at = (name: string, nth = 0) =>
    vi.waitFor(() => {
      const all = app.fake.sessions.filter((each) => each.name === name);
      const session = all[nth];
      if (!session?.pushed.length) throw new Error('not yet');
      return session;
    }, SOON);
  const builderOf = (id: number, nth = 0) =>
    vi.waitFor(() => {
      const session = app.fake.sessions.filter(
        ({ options, name }) => name !== 'reviewer' && options.cwd === toCopy(id)
      )[nth];
      if (!session?.pushed.length) throw new Error('not yet');
      return session;
    }, SOON);
  const build = async (id: number, nth = 0) => {
    const session = await builderOf(id, nth);
    writeFileSync(join(toCopy(id), 'a.ts'), `made by ${id}, ${nth}\n`);
    session.hand({ done: true, message: `Built ${id}.` });
  };
  const pick = (session: Session, ticket: number) =>
    session.hand({ ticket, message: `${ticket} is the best.` });
  const use = async (session: Session, tool_name: string, input = {}) => {
    const guard = session.options.hooks?.PreToolUse?.[0]
      ?.hooks[0] as HookCallback;
    const answer = await guard(
      {
        ...{ hook_event_name: 'PreToolUse', tool_name, tool_input: input },
        cwd: session.options.cwd,
      } as never,
      undefined,
      { signal: new AbortController().signal }
    );
    const said = 'hookSpecificOutput' in answer && answer.hookSpecificOutput;
    if (!said || !('permissionDecisionReason' in said)) return 'yes';
    return said.permissionDecisionReason;
  };
  const buildAll = async () => {
    await ask({ agents: 3, text: 'A file please' });
    await Promise.all([1, 2, 3].map((id) => build(id)));
    return at('reviewer');
  };

  return {
    ...{ app, project, git, reopen },
    ...{
      readFile,
      toCopy,
      count,
      ask,
      look,
      settled,
      at,
      builderOf,
      build,
      pick,
      use,
      buildAll,
    },
  };
};

describe.concurrent('a swarm', { timeout: 60_000 }, () => {
  afterAll(async () => {
    await Promise.all(opened.map((boards) => boards.closeAll()));
    for (const root of roots) {
      rmSync(root, { recursive: true, force: true, maxRetries: 5 });
    }
  });

  it('gives each of three agents its own copy and branch', async () => {
    const { app, project, git, count, ask, builderOf } = await start();
    app.flow = { ...app.flow, atOnce: 1 };
    await app.boards.pause({ project, paused: true });
    const how = { model: 'opus', effort: 'max' };
    expect(await ask({ agents: 3, text: ' A file please ', ...how })).toEqual({
      tickets: [1, 2, 3],
    });
    expect(await count()).toEqual({
      worktrees: 3,
      branches: 'office/1\noffice/2\noffice/3',
    });
    expect(await git('worktree', 'list')).toMatch(
      /worktrees\/office-1 .*\[office\/1\][\s\S]*office-2 .*\[office\/2\][\s\S]*office-3 .*\[office\/3\]/
    );
    const tickets = await readTickets(app.boards, project);
    expect(tickets).toHaveLength(3);
    for (const [i, ticket] of tickets.entries()) {
      expect(ticket).toMatchObject({
        ...{ id: i + 1, request: i + 1, swarm: 1, picked: false },
        ...{ step: 'doing', state: 'waiting', agent: 'backend' },
        ...{ wish: 'A file please', brief: 'A file please', ...how },
      });
      expect(ticket).not.toHaveProperty('isPicking');
    }
    expect(app.fake.sessions).toHaveLength(0);
    await app.boards.pause({ project, paused: false });
    const first = await builderOf(1);
    expect(first.pushed[0]?.match(/A file please/g)).toHaveLength(2);
    expect(first.options).toMatchObject(how);
    await later();
    expect(app.fake.sessions).toHaveLength(1);
  });

  it.each([1, 6, 2.5, '3', undefined])(
    'does not start with %s agents',
    async (agents) => {
      const { count, ask, look } = await start();
      await expect(ask({ agents, text: 'A file please' })).rejects.toThrow();
      expect(await look()).toEqual([]);
      expect(await count()).toEqual(NOTHING);
    }
  );

  it('needs either a text or a ticket', async () => {
    const { count, ask } = await start();
    const both = { agents: 2, text: 'A file please', ticket: 1 };
    await expect(ask(both)).rejects.toThrow('either a text or a ticket');
    await expect(ask({ agents: 2 })).rejects.toThrow('either');
    await expect(ask({ agents: 2, text: ' ' })).rejects.toThrow();
    expect(await count()).toEqual(NOTHING);
  });

  it('makes nothing in a folder without git history', async () => {
    const { project, git, ask, look } = await start();
    rmSync(join(project, '.git'), { recursive: true, force: true });
    const asked = { agents: 3, text: 'A file please' };
    const why = 'A swarm needs git history in this folder.';
    await expect(ask(asked)).rejects.toThrow(why);
    await git('init', '--quiet');
    await expect(ask(asked)).rejects.toThrow(why);
    expect(await look()).toEqual([]);
    expect(await git('branch', '--list')).toBe('');
    expect(existsSync(join(project, '.claude/worktrees'))).toBe(false);
  });

  it('needs somebody who builds and somebody who reviews', async () => {
    const { app, project, count, ask } = await start();
    app.flow = { ...app.flow, routes: [wireTeam('translator', 'backend')] };
    const asked = { agents: 2, text: 'A file please' };
    await expect(ask(asked)).rejects.toThrow('somebody who reviews');
    const fit = { ...wireTeam('frontend', 'reviewer'), id: 'quick' };
    app.flow = { ...app.flow, routes: [...app.flow.routes, fit] };
    const named = { ...asked, route: app.flow.routes[0]?.id };
    await expect(ask(named)).rejects.toThrow('somebody who reviews');
    await expect(ask({ ...asked, route: 'gone' })).rejects.toThrow('Setup');
    const who = { ...asked, route: 'quick', agent: 'backend' };
    await expect(ask(who)).rejects.toThrow('not on this route');
    expect(await count()).toEqual(NOTHING);
    await ask(asked);
    const tickets = await readTickets(app.boards, project);
    expect(tickets).toMatchObject([
      { route: 'quick', agent: 'frontend' },
      { route: 'quick', agent: 'frontend' },
    ]);
  });

  it('removes what it made when a copy fails midway', async () => {
    const { app, count, ask, look } = await start();
    const { open: make } = app.copies;
    vi.spyOn(app.copies, 'open').mockImplementation(async (...props) => {
      if (props[1] === 3) throw new Error('disk full');
      return make(...props);
    });
    const asked = { agents: 3, text: 'A file please' };
    await expect(ask(asked)).rejects.toThrow('disk full');
    expect(await look()).toEqual([]);
    expect(await count()).toEqual(NOTHING);
  });

  it('removes what it made when the app closes midway', async () => {
    const { app, reopen, count, ask, look } = await start();
    const { open: make } = app.copies;
    let closed: Promise<void> | undefined;
    vi.spyOn(app.copies, 'open').mockImplementation(async (...props) => {
      const made = await make(...props);
      closed ??= app.boards.closeAll();
      return made;
    });
    const asked = { agents: 3, text: 'A file please' };
    await expect(ask(asked)).rejects.toThrow('closed');
    await closed;
    expect(await count()).toEqual(NOTHING);
    await reopen();
    expect(await look()).toEqual([]);
  });

  it('takes the place of a ticket that nobody has started', async () => {
    const { app, project, count, ask, look, builderOf, build, at } =
      await start();
    await app.boards.pause({ project, paused: true });
    const how = { model: 'opus', effort: 'low' } as const;
    await app.boards.create({ project, text: 'A file please', ...how });
    await app.boards.message({ project, ticket: 1, text: 'In blue' });
    const both = [ask({ agents: 2, ticket: 1 }), ask({ agents: 2, ticket: 1 })];
    const answers = await Promise.allSettled(both);
    expect(answers.map(({ status }) => status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(await look()).toEqual(['2 doing waiting', '3 doing waiting']);
    const tickets = await readTickets(app.boards, project);
    const same = { wish: 'A file please', swarm: 2, ...how };
    expect(tickets).toMatchObject([same, same]);
    expect(await count()).toEqual({
      worktrees: 2,
      branches: 'office/2\noffice/3',
    });
    await expect(ask({ agents: 2, ticket: 2 })).rejects.toThrow('nobody has');
    await app.boards.pause({ project, paused: false });
    expect((await builderOf(3)).pushed[0]).toContain('The user says: In blue');
    await build(2);
    await build(3);
    expect((await at('reviewer')).pushed[0]).toContain('In blue');
  });

  it('leaves a ticket alone that somebody has started', async () => {
    const { app, project, count, ask, look, at } = await start();
    await app.boards.create({ project, text: 'A file please' });
    await at('translator');
    await expect(ask({ agents: 2, ticket: 1 })).rejects.toThrow('nobody has');
    await app.boards.pause({ project, paused: true });
    await expect(ask({ agents: 2, ticket: 1 })).rejects.toThrow('nobody has');
    expect(await look()).toEqual(['1 spec waiting']);
    expect((await count()).worktrees).toBe(1);
  });

  it('lets the reviewer pick one, and merges only after your yes', async () => {
    const {
      app,
      project,
      git,
      readFile,
      toCopy,
      count,
      ask,
      look,
      settled,
      at,
      build,
      pick,
      use,
      builderOf,
    } = await start();
    await ask({ agents: 3, text: 'A file please' });
    await build(1);
    await build(2);
    await settled(['1 doing ready', '2 doing ready', '3 doing working']);
    await builderOf(3);
    await later(50);
    expect(app.fake.sessions).toHaveLength(3);
    await build(3);
    const reviewer = await at('reviewer');
    expect(await look()).toEqual([
      '1 review working',
      '2 doing ready',
      '3 doing ready',
    ]);
    const [prompt = ''] = reviewer.pushed;
    for (const id of [1, 2, 3]) {
      expect(prompt).toContain(toCopy(id));
      expect(prompt).toContain(`+made by ${id}, 0`);
      expect(prompt).toContain(`Backend says about ${id}: Built ${id}.`);
    }
    expect(await use(reviewer, 'Read', { file_path: toCopy(2) })).toBe('yes');
    expect(await use(reviewer, 'mcp__office__send_message')).toBe('yes');
    const own = { file_path: join(toCopy(1), 'a.ts') };
    const writes = { command: 'echo a > a.ts' };
    const onlyReads = expect.stringContaining('You only choose here');
    expect(await use(reviewer, 'Edit', own)).toEqual(onlyReads);
    expect(await use(reviewer, 'Bash', writes)).toEqual(onlyReads);
    expect(await use(reviewer, 'Monitor', writes)).toEqual(onlyReads);

    pick(reviewer, 2);
    await settled(['1 doing ready', '2 review merge', '3 doing ready']);
    const board = await app.boards.read(project);
    const tickets = await readTickets(app.boards, project);
    expect(tickets.map(({ picked }) => picked)).toEqual([
      ...[false, true, false],
    ]);
    expect(board.said.at(-1)).toMatchObject({
      ...{ from: 'reviewer', to: 'you', ticket: 2, text: '2 is the best.' },
    });
    await later(50);
    expect(app.fake.sessions).toHaveLength(4);
    expect(readFile('a.ts')).toBe('yours');
    expect(await git('status', '--porcelain')).toBe('');
    expect(await git('log', '--format=%s')).toBe('chore: start');
    expect((await count()).worktrees).toBe(3);

    await expect(app.boards.merge({ project, ticket: 1 })).rejects.toThrow(
      'ready'
    );
    const loser = app.boards.message({ project, ticket: 1, text: 'In blue' });
    await expect(loser).rejects.toThrow('2 was picked');
    await app.boards.merge({ project, ticket: 2 });
    expect(readFile('a.ts')).toBe('made by 2, 0');
    expect(await git('log', '--format=%s')).toBe(
      'feat: a file please\nchore: start'
    );
    expect(await look()).toEqual(['1 done done', '2 done done', '3 done done']);
    expect(await count()).toEqual(NOTHING);
    expect(readdirSync(join(project, '.claude/worktrees'))).toEqual([]);
  });

  it('removes nothing when the merge clashes, and reviews it as usual', async () => {
    const {
      app,
      project,
      git,
      readFile,
      count,
      settled,
      at,
      build,
      pick,
      buildAll,
    } = await start();
    pick(await buildAll(), 1);
    await settled(['1 review merge', '2 doing ready', '3 doing ready']);
    writeFileSync(join(project, 'a.ts'), 'yours, later\n');
    await git('commit', '--quiet', '-am', 'fix: yours');
    await app.boards.merge({ project, ticket: 1 });
    await settled(['1 doing working', '2 doing ready', '3 doing ready']);
    expect((await count()).worktrees).toBe(3);
    expect((await readTickets(app.boards, project))[0]?.picked).toBe(true);
    await build(1, 1);
    const reviewer = await at('reviewer', 1);
    expect(reviewer.pushed[0]).toContain('Your step: review the ticket');
    reviewer.hand(GOOD);
    await settled(['1 review merge', '2 doing ready', '3 doing ready']);
    await app.boards.merge({ project, ticket: 1 });
    expect(readFile('a.ts')).toBe('made by 1, 1');
    expect(await count()).toEqual(NOTHING);
  });

  it('keeps everything when the merge fails', async () => {
    const { app, project, count, look, settled, pick, buildAll } =
      await start();
    pick(await buildAll(), 1);
    await settled(['1 review merge', '2 doing ready', '3 doing ready']);
    writeFileSync(join(project, 'a.ts'), 'not committed\n');
    await expect(app.boards.merge({ project, ticket: 1 })).rejects.toThrow(
      'a.ts'
    );
    expect(await look()).toEqual([
      ...['1 review merge', '2 doing ready', '3 doing ready'],
    ]);
    expect((await count()).worktrees).toBe(3);
  });

  it('pauses builds and the pick, and goes on after closing too', async () => {
    const {
      app,
      project,
      reopen,
      ask,
      look,
      settled,
      at,
      builderOf,
      build,
      pick,
    } = await start();
    await ask({ agents: 2, text: 'A file please' });
    const first = await builderOf(1);
    await builderOf(2);
    await app.boards.pause({ project, paused: true });
    expect(first.isClosed).toBe(true);
    expect(await look()).toEqual(['1 doing waiting', '2 doing waiting']);
    await app.boards.pause({ project, paused: false });
    await build(1, 1);
    await build(2, 1);
    const reviewer = await at('reviewer');
    await app.boards.pause({ project, paused: true });
    expect(reviewer.isClosed).toBe(true);
    expect(await look()).toEqual(['1 review waiting', '2 doing ready']);
    await later(50);
    const { length } = app.fake.sessions;
    expect(length).toBe(5);
    await app.boards.pause({ project, paused: false });
    await at('reviewer', 1);
    await reopen();
    expect(await look()).toEqual(['1 review waiting', '2 doing ready']);
    expect(app.fake.sessions).toHaveLength(0);
    await app.boards.pause({ project, paused: false });
    pick(await at('reviewer'), 2);
    await settled(['1 doing ready', '2 review merge']);
  });

  const reachLimit = (session: Session) =>
    session.send({
      type: 'rate_limit_event',
      rate_limit_info: {
        status: 'rejected',
        resetsAt: Math.round(Date.now() / 1000) + 3600,
      },
    });

  it('starts no build and no pick once your limit is reached', async () => {
    const { app, project, reopen, ask, settled, builderOf, build } =
      await start();
    app.flow = { ...app.flow, atOnce: 1 };
    await ask({ agents: 2, text: 'A file please' });
    reachLimit(await builderOf(1));
    await build(1);
    await settled(['1 doing ready', '2 doing waiting']);
    await later(50);
    expect(app.fake.sessions).toHaveLength(1);
    await reopen();
    await app.boards.pause({ project, paused: false });
    reachLimit(await builderOf(2));
    await build(2);
    await settled(['1 review waiting', '2 doing ready']);
    await later(50);
    expect(app.fake.sessions).toHaveLength(1);
  });

  it('counts the tokens of the pick, and stops it at your limit', async () => {
    const { app, project, settled, at, pick, buildAll } = await start();
    app.flow = { ...app.flow, mostTokens: 100_000 };
    const reviewer = await buildAll();
    const usage = { input_tokens: 120_000, output_tokens: 1 };
    const message = { id: 'a', usage, content: [] };
    reviewer.send({ type: 'assistant', message });
    await settled(['1 review limit', '2 doing ready', '3 doing ready']);
    expect((await readTickets(app.boards, project))[0]?.tokens).toBe(120_001);
    await app.boards.retry({ project, ticket: 1 });
    pick(await at('reviewer', 1), 3);
    await settled(['1 doing ready', '2 doing ready', '3 review merge']);
  });

  it('waits with the pick for a build that you sent back', async () => {
    const { app, project, settled, at, build, pick, buildAll } = await start();
    const reviewer = await buildAll();
    await app.boards.message({ project, ticket: 2, text: 'In blue' });
    await settled(['1 doing ready', '2 doing working', '3 doing ready']);
    expect(reviewer.isClosed).toBe(true);
    await build(2, 1);
    const again = await at('reviewer', 1);
    expect(again.pushed[0]).toContain('+made by 2, 1');
    expect(again.pushed[0]).toContain('The user added: In blue');
    pick(again, 2);
    await settled(['1 doing ready', '2 review merge', '3 doing ready']);
  });

  it('asks you when a build is stuck or the pick makes no sense', async () => {
    const { app, project, ask, settled, at, builderOf, build, pick } =
      await start();
    await ask({ agents: 2, text: 'A file please' });
    await build(1);
    (await builderOf(2)).hand({ done: false, message: 'Which file?' });
    await settled(['1 doing ready', '2 doing stuck']);
    await app.boards.message({ project, ticket: 2, text: 'This one' });
    await build(2, 1);
    pick(await at('reviewer'), 7);
    await settled(['1 review stuck', '2 doing ready']);
    const [first] = await readTickets(app.boards, project);
    expect(first?.problem).toContain('1 and 2');
    await app.boards.retry({ project, ticket: 1 });
    pick(await at('reviewer', 1), 1);
    await settled(['1 review merge', '2 doing ready']);
  });

  it('says so when nobody is left to pick', async () => {
    const { app, project, ask, settled, at, build, pick } = await start();
    await ask({ agents: 2, text: 'A file please' });
    const { routes } = app.flow;
    app.flow = { ...app.flow, routes: [wireTeam('backend')] };
    await app.boards.refresh(project);
    await build(1);
    await build(2);
    await settled(['1 doing stuck', '2 doing ready']);
    const [first] = await readTickets(app.boards, project);
    expect(first?.problem).toContain('Nobody on its route can choose');
    app.flow = { ...app.flow, routes };
    await app.boards.refresh(project);
    await app.boards.retry({ project, ticket: 1 });
    pick(await at('reviewer'), 1);
    await settled(['1 review merge', '2 doing ready']);
  });

  it('goes on with the rest when you throw one away', async () => {
    const { app, project, toCopy, count, look, settled, at, pick, buildAll } =
      await start();
    await buildAll();
    await app.boards.discard({ project, ticket: 2 });
    const second = await at('reviewer', 1);
    expect(second.pushed[0]).not.toContain(toCopy(2));
    expect(await look()).toEqual(['1 review working', '3 doing ready']);
    await app.boards.discard({ project, ticket: 1 });
    expect(second.isClosed).toBe(true);
    const third = await at('reviewer', 2);
    expect(third.options.cwd).toBe(toCopy(3));
    expect(await count()).toEqual({ worktrees: 1, branches: 'office/3' });
    pick(third, 3);
    await settled(['3 review merge']);
  });

  it('throws the whole swarm away with the picked one', async () => {
    const { app, project, readFile, count, look, settled, pick, buildAll } =
      await start();
    pick(await buildAll(), 2);
    await settled(['1 doing ready', '2 review merge', '3 doing ready']);
    await app.boards.discard({ project, ticket: 3 });
    expect(await look()).toEqual(['1 doing ready', '2 review merge']);
    vi.spyOn(app.copies, 'remove').mockRejectedValueOnce(new Error('in use'));
    const failing = app.boards.discard({ project, ticket: 2 });
    await expect(failing).rejects.toThrow('in use');
    expect(await look()).toEqual(['1 doing ready', '2 review merge']);
    await app.boards.discard({ project, ticket: 2 });
    expect(await look()).toEqual([]);
    expect((await app.boards.read(project)).said.at(-1)?.text).toBe(
      'You threw away 1 and 2.'
    );
    expect(await count()).toEqual(NOTHING);
    expect(readFile('a.ts')).toBe('yours');
  });

  it('does not start from what is said, by an agent or by you', async () => {
    const { app, project, count, at } = await start();
    const text = '/swarm 3 x';
    await app.boards.create({ project, text });
    const translator = await at('translator');
    const { office } = translator.options.mcpServers as unknown as Record<
      string,
      { instance: { _registeredTools: Record<string, { handler: unknown }> } }
    >;
    const tools = office?.instance._registeredTools ?? {};
    expect(Object.keys(tools)).toEqual(['send_message']);
    const send = tools.send_message?.handler as (
      words: { to: string; text: string },
      more: unknown
    ) => Promise<unknown>;
    for (const to of ['user', 'backend']) await send({ to, text }, {});
    await app.boards.message({ project, ticket: 1, text });
    const chats = createChats({
      claude: app.fake.claude as never,
      history: { readNew: async () => ({ messages: [] }) } as never,
      asks: createAsks(),
      checkFolder: async () => {},
      emit: () => {},
    });
    const how = { model: 'haiku', effort: 'low', plan: false } as const;
    await chats.start({ project, text, images: [], ...how });
    await vi.waitFor(() => expect(app.fake.sessions).toHaveLength(2), SOON);
    await later(50);
    const tickets = await readTickets(app.boards, project);
    expect(tickets).toMatchObject([{ id: 1, swarm: null, wish: text }]);
    expect((await count()).branches).toBe('office/1');
    chats.closeAll();
  });
});
