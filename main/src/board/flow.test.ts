import { describe, expect, it } from 'vitest';

import {
  addRequest,
  moveOn,
  pass,
  passOn,
  pickNext,
  retry,
  takeResult,
  tell,
} from './flow';
import type { Result, ResultOf } from './results';
import type { SavedBoard, SavedTicket } from './savedBoard';
import { wireUp } from './upgradeFlow';

import type { FlowSchema, RouteSchema, WireSchema } from '~shared/board';
import { draftRoute } from '~shared/routes/draftRoute';
import { removeBlock } from '~shared/routes/removeBlock';
import { DONE, START, USUAL_STEPS } from '~shared/steps';

type Work = Pick<SavedBoard, 'tickets' | 'nextId' | 'requests'>;

const TEAM = [
  { agent: 'translator', step: 'spec' },
  { agent: 'manager', step: 'todo' },
  { agent: 'backend', step: 'doing' },
  { agent: 'frontend', step: 'doing' },
  { agent: 'reviewer', step: 'review' },
];
const wired = (
  options: { askAfter?: string[]; rounds?: number } = {},
  steps = USUAL_STEPS,
  team = TEAM
): FlowSchema => ({
  steps,
  routes: [wireUp(team, steps, { askAfter: [], rounds: 2, ...options })],
  mascots: {},
  mostRuns: 50,
  mostTokens: 1_000_000,
  atOnce: 5,
  pauseAt: 80,
  bring: [],
});
const FLOW = wired();
const TURNS = wired(
  {},
  USUAL_STEPS.map((step) =>
    step.id === 'doing' ? { ...step, share: 'turns' } : step
  )
);
const EMPTY: Work = { tickets: [], nextId: 12, requests: {} };
const only = (...steps: string[]) =>
  wired(
    {},
    USUAL_STEPS,
    TEAM.filter(({ step }) => steps.includes(step))
  );

const SPEC: ResultOf<'spec'> = {
  title: 'Grades file',
  spec: 'The spec',
  checks: ['It downloads'],
  message: 'Ready.',
};
const part = (agent: string, after: number[] = [], files: string[] = []) => ({
  title: `Part of ${agent}`,
  next: `doing/${agent}`,
  brief: `For ${agent}`,
  checks: [],
  after,
  files,
  message: `Take it, ${agent}.`,
});

const play = (flow = FLOW, copies = true) => {
  let work = EMPTY;
  const said: string[] = [];
  const game = {
    get: (id: number) => {
      const ticket = work.tickets.find((each) => each.id === id);
      if (!ticket) throw new Error(`no ${id}`);
      return ticket;
    },
    look: () =>
      work.tickets.map(({ id, step, state, need }) =>
        [id, step, need ?? state].join(' ')
      ),
    said,
    next: () => {
      const running = work.tickets.flatMap(({ id, agent, state }) =>
        state === 'working' && agent ? [{ ticket: id, agent }] : []
      );
      return pickNext(flow, work, running, copies);
    },
    ask: (wish: string, choice = {}) => {
      work = addRequest(flow, work, wish, choice);
      return game;
    },
    start: (most = 9) => {
      const started: string[] = [];
      work = moveOn(flow, work, copies);
      while (started.length < most) {
        const next = game.next();
        if (!next) break;
        const { ticket, agent } = next;
        started.push(`${agent} ${ticket}`);
        work = {
          ...work,
          tickets: work.tickets.map((each) =>
            each.id === ticket
              ? {
                  ...each,
                  agent,
                  state: 'working',
                  runCount: each.runCount + 1,
                  runs: [...each.runs, { agent, step: each.step, chatId: '' }],
                }
              : each
          ),
        };
      }
      return started;
    },
    finish: (id: number, result: Result, isUnchanged = false) => {
      const moved = takeResult(flow, work, id, result, copies, isUnchanged);
      work = moved.work;
      said.push(...moved.said.map(({ from, to }) => `${from} > ${to}`));
      return game;
    },
    spec: (id: number) => game.finish(id, { job: 'spec', value: SPEC }),
    split: (id: number, ...tickets: ReturnType<typeof part>[]) =>
      game.finish(id, {
        job: 'split',
        value: { tickets, commit: 'feat: grades' },
      }),
    build: (id: number, done = true, isUnchanged = false) =>
      game.finish(
        id,
        { job: 'build', value: { done, message: 'Built.' } },
        isUnchanged
      ),
    review: (id: number, passed: boolean, check = passed) =>
      game.finish(id, {
        job: 'check',
        value: { passed, checks: [check], message: 'Looked at it.' },
      }),
    edit: (id: number, part: Partial<SavedTicket>) => {
      work = {
        ...work,
        tickets: work.tickets.map((ticket) =>
          ticket.id === id ? { ...ticket, ...part } : ticket
        ),
      };
      return game;
    },
    pass: (id: number) => {
      work = pass(flow, work, id, copies);
      return game;
    },
    retry: (id: number) => {
      work = retry(work, id, copies);
      return game;
    },
    change: (next: FlowSchema) => {
      work = moveOn(next, work, copies);
      return game;
    },
    save: () => work,
    /** Goes on with another setup. */
    load: (other: { save: () => Work }) => {
      work = other.save();
      return game;
    },
    tell: (id: number, text: string) => {
      work = tell(flow, work, id, text, copies).work;
      return game;
    },
  };
  return game;
};
const playBuilt = () => {
  const game = play().ask('A wish');
  game.start();
  game.spec(12).start();
  game.split(12, part('backend'), part('frontend')).start();
  game.build(12).build(13);
  return game;
};

describe('a request', () => {
  it('keeps the model and effort you chose, also when it is split', () => {
    const how = { model: 'opus', effort: 'high' } as const;
    const game = play().ask('A wish', how);
    expect(game.get(12)).toMatchObject(how);
    game.start();
    game.spec(12).start();
    game.split(12, part('backend'), part('frontend'));
    expect(game.get(12)).toMatchObject(how);
    expect(game.get(13)).toMatchObject(how);
  });
  it('goes from your words to a merge', () => {
    const game = play().ask('Teachers want   their grades');
    expect(game.get(12).title).toBe('Teachers want their grades');
    expect(game.start()).toEqual(['translator 12']);
    game.spec(12);
    expect(game.get(12)).toMatchObject({
      title: 'Grades file',
      brief: 'The spec',
      checks: [{ text: 'It downloads', state: 'open' }],
    });
    expect(game.start()).toEqual(['manager 12']);
    game.split(12, part('backend'), part('frontend'));
    expect(game.look()).toEqual(['12 doing waiting', '13 doing waiting']);
    expect(game.start()).toEqual(['backend 12', 'frontend 13']);
    game.build(12);
    expect(game.start()).toEqual([]);
    game.build(13);
    expect(game.start()).toEqual(['reviewer 12', 'reviewer 13']);
    game.review(12, true);
    expect(game.look()).toEqual(['12 review ready', '13 review working']);
    game.review(13, true);
    expect(game.look()).toEqual(['12 review merge', '13 review ready']);
    expect(game.said).toEqual([
      'translator > manager',
      'manager > null',
      'manager > backend',
      'manager > frontend',
      'backend > reviewer',
      'frontend > reviewer',
      'reviewer > backend',
      'reviewer > frontend',
    ]);
  });

  it('skips steps nobody stands on', () => {
    const game = play(only('doing')).ask('Fix it');
    expect(game.start()).toEqual(['backend 12']);
    game.build(12);
    expect(game.look()).toEqual(['12 doing merge']);
    expect(() => play(only()).ask('Fix it')).toThrow('Nobody works');
  });

  it('is done right away when there is nothing to merge', () => {
    const game = play(only('doing'), false).ask('Fix it');
    game.start();
    expect(game.build(12).look()).toEqual(['12 done done']);
  });

  it('waits for your yes where you want to be asked', () => {
    const game = play(wired({ askAfter: ['spec', 'todo'] })).ask('A wish');
    game.start();
    game.spec(12);
    expect(game.look()).toEqual(['12 spec go']);
    expect(game.said).toEqual(['translator > you']);
    expect(game.start()).toEqual([]);
    game.tell(12, 'Only this year');
    expect(game.get(12).note).toBe('The user says: Only this year');
    expect(game.start()).toEqual(['translator 12']);
    game.spec(12).pass(12).start();
    game.split(12, part('backend'), part('frontend'));
    expect(game.look()).toEqual(['12 todo go', '13 todo ready']);
    game.tell(13, 'Leave this out').start();
    expect(game.get(12).note).toBe(
      'The user says: About the part "Part of frontend": Leave this out'
    );
    game.split(12, part('backend'));
    expect(game.look()).toEqual(['12 todo go']);
    game.pass(12);
    expect(game.look()).toEqual(['12 doing waiting']);
    expect(() => game.pass(12)).toThrow('does not wait');
  });
});

describe('the review', () => {
  it('sends work back to who built it, and asks you after some rounds', () => {
    const game = playBuilt();
    game.start();
    game.review(12, false, true);
    expect(game.look()).toEqual(['12 doing waiting', '13 review working']);
    expect(game.start()).toEqual([]);
    game.review(13, true);
    expect(game.get(12)).toMatchObject({
      agent: 'backend',
      rounds: 1,
      note: 'Reviewer sent it back: Looked at it.',
      checks: [{ state: 'passed' }],
    });
    expect(game.start()).toEqual(['backend 12']);
    game.build(12);
    expect(game.start()).toEqual(['reviewer 12']);
    game.review(12, false, true).start();
    game.build(12).start();
    game.review(12, false, true);
    expect(game.get(12)).toMatchObject({ need: 'rounds', rounds: 2 });
    game.retry(12);
    expect(game.get(12).note).toBe('The review still failed: Looked at it.');
    game.start();
    game.build(12).start();
    game.review(12, false, true).pass(12);
    expect(game.get(12)).toMatchObject({ need: 'merge', problem: '' });
  });

  it('is not disturbed by changes to the other parts', () => {
    const game = playBuilt();
    expect(game.start(1)).toEqual(['reviewer 12']);
    game.tell(13, 'Make it blue');
    expect(game.look()).toEqual(['12 review working', '13 doing waiting']);
    expect(game.get(13)).toMatchObject({
      note: 'The user says: Make it blue',
      brief: 'For frontend\n\nThe user added: Make it blue',
    });
    expect(game.start()).toEqual([]);
    game.review(12, true);
    expect(game.start()).toEqual(['frontend 13']);
  });

  it('lets you change finished work, and asks again after that', () => {
    const game = playBuilt();
    game.start();
    game.review(12, true).start();
    game.review(13, true).tell(13, 'Make it blue');
    expect(game.look()).toEqual(['12 review ready', '13 doing waiting']);
    expect(game.start()).toEqual(['frontend 13']);
    game.build(13).start();
    game.review(13, true);
    expect(game.look()).toEqual(['12 review merge', '13 review ready']);
  });
});

describe('a builder', () => {
  it('can get stuck and try again', () => {
    const game = play(only('doing')).ask('Fix it');
    game.start();
    game.build(12, false);
    expect(game.get(12)).toMatchObject({ need: 'stuck', problem: 'Built.' });
    expect(game.retry(12).start()).toEqual(['backend 12']);
    game.build(12, false).tell(12, 'Use the other file');
    expect(game.get(12)).toMatchObject({ state: 'waiting', problem: '' });
  });
  it('waits for a ticket it depends on', () => {
    const game = play().ask('A wish');
    game.start();
    game.spec(12).start();
    game.split(12, part('backend', [2]), part('frontend', [1]));
    expect(game.get(12).after).toEqual([]);
    expect(game.start()).toEqual(['backend 12']);
    game.build(12);
    expect(game.start()).toEqual(['frontend 13']);
  });
  it('takes the next ticket when builders take turns', () => {
    const game = play(TURNS).ask('A wish');
    game.start();
    game.spec(12).start();
    game.split(12, part('frontend'), part('frontend'), part('frontend'));
    expect(game.start(2)).toEqual(['backend 12', 'frontend 13']);
    game.build(13);
    expect(game.start()).toEqual(['frontend 14']);
  });
  it('takes one more when everybody is busy', () => {
    const game = play(TURNS).ask('A wish');
    game.start();
    game.spec(12).start();
    game.split(12, part(''), part(''), part(''));
    expect(game.start()).toEqual(['backend 12', 'frontend 13', 'backend 14']);
  });
});

describe('a change in Setup', () => {
  it('moves tickets on from a step nobody stands on anymore', () => {
    const game = playBuilt();
    game.change(only('spec', 'todo', 'doing'));
    expect(game.look()).toEqual(['12 review merge', '13 review ready']);
    const early = play().ask('A wish').change(only('todo', 'doing'));
    expect(early.look()).toEqual(['12 todo waiting']);
  });
  it('keeps the spec when the route changed while it was written', () => {
    const work = addRequest(FLOW, EMPTY, 'A file with grades');
    const flow = only('doing', 'review');
    const value = { ...SPEC, next: 'todo/manager' };
    const moved = takeResult(flow, work, 12, { job: 'spec', value }, true);
    expect(moved.work.tickets).toMatchObject([
      {
        need: 'stuck',
        title: 'Grades file',
        brief: 'The spec',
        checks: [{ text: 'It downloads', state: 'open' }],
      },
    ]);
    expect(moved.work.requests[12]?.spec).toBe('The spec');
    const [next] = moveOn(flow, retry(moved.work, 12, true), true).tickets;
    expect(next).toMatchObject({ step: 'doing', brief: 'The spec' });
  });
  it('never skips the building', () => {
    const game = play(only('doing', 'review')).ask('A wish');
    game.change(only('review'));
    expect(game.look()).toEqual(['12 doing stuck']);
    expect(game.get(12).problem).toContain('Nobody on its route');
    game.change(FLOW);
    expect(game.retry(12).start()).toEqual(['backend 12']);
  });
});

describe('several requests', () => {
  it('split once more with all your words, not twice', () => {
    const game = play(wired({ askAfter: ['todo'] })).ask('A wish');
    game.start();
    game.spec(12).start();
    game.split(12, part('backend'), part('frontend'));
    game.tell(12, 'Use red').start();
    game.tell(13, 'And blue');
    expect(game.start()).toEqual([]);
    expect(game.look()).toEqual(['12 todo working', '13 todo ready']);
    expect(game.get(12).note).toContain('And blue');
  });

  it('go on side by side, also with the same agent', () => {
    const game = play().ask('One').ask('Two');
    expect(game.start()).toEqual(['translator 12', 'translator 13']);
    game.spec(12);
    expect(game.start()).toEqual(['manager 12']);
    game.spec(13).split(12, part('backend'), part('backend'));
    expect(game.look()).toEqual([
      '13 todo waiting',
      '12 doing waiting',
      '14 doing waiting',
    ]);
    expect(game.start()).toEqual(['backend 12', 'backend 14', 'manager 13']);
    game.split(13, part('backend'));
    expect(game.start()).toEqual(['backend 13']);
  });
  it('finish what is furthest first', () => {
    const game = play(wired({ askAfter: ['spec'] }))
      .ask('One')
      .ask('Two');
    game.start();
    game.spec(12).start();
    game.spec(13).pass(13).tell(12, 'Only this year');
    expect(game.look()).toEqual(['12 spec waiting', '13 todo waiting']);
    expect(game.next()).toEqual({ ticket: 13, agent: 'manager' });
  });
});

describe('requests that share your folder', () => {
  const playTwo = (
    one: ReturnType<typeof part>[],
    two: ReturnType<typeof part>[]
  ) => {
    const game = play(FLOW, false).ask('One').ask('Two');
    game.start();
    game.spec(12).spec(13).start();
    return game.split(12, ...one).split(13, ...two);
  };
  const change = (...files: string[]) => part('backend', [], files);

  it('run together when they change different files', () => {
    const game = playTwo([change('a.ts')], [change('b.ts', 'c.ts')]);
    expect(game.get(13).files).toEqual(['b.ts', 'c.ts']);
    expect(game.start()).toEqual(['backend 12', 'backend 13']);
    game.build(12).build(13);
    expect(game.start()).toEqual(['reviewer 12', 'reviewer 13']);
  });
  it('take turns when they change the same file', () => {
    const game = playTwo(
      [change('web/A.ts')],
      [change('b.ts', '.\\web\\a.ts')]
    );
    expect(game.start()).toEqual(['backend 12']);
    game.build(12);
    expect(game.start()).toEqual(['reviewer 12']);
    game.review(12, true);
    expect(game.start()).toEqual(['backend 13']);
  });
  it.each([
    ['first', [change()], [change('b.ts')]],
    ['second', [change('a.ts')], [change()]],
    ['third', [change('a.ts'), change()], [change('b.ts')]],
  ])('take turns when files are not known: %s', (_, one, two) => {
    const game = playTwo(one, two);
    expect(game.start().map((each) => each.split(' ')[1])).not.toContain('13');
  });
  it('keep their files while they are stuck', () => {
    const game = playTwo([change('a.ts')], [change('a.ts')]);
    game.start();
    game.build(12, false);
    expect(game.look()).toContain('12 doing stuck');
    expect(game.start()).toEqual([]);
    expect(game.retry(12).start()).toEqual(['backend 12']);
  });
  it('never wait for each other', () => {
    const game = playTwo(
      [change('a.ts'), part('frontend', [1], ['b.ts'])],
      [change('b.ts'), part('frontend', [1], ['a.ts'])]
    );
    expect(game.start()).toEqual(['backend 12']);
    game.build(12);
    expect(game.start()).toEqual(['frontend 14']);
    game.build(14);
    expect(game.start()).toEqual(['reviewer 12', 'reviewer 14']);
    game.review(12, true).review(14, true);
    expect(game.start()).toEqual(['backend 13']);
  });
});

const wire = (from: string, to: string, more: Partial<WireSchema> = {}) => ({
  ...{ from, to, when: 'done' as const, ask: false, most: 3, hint: '' },
  ...more,
});
const BUILDERS = TEAM.filter(({ step }) => step === 'doing');

describe('several routes', () => {
  const [feature] = FLOW.routes as [RouteSchema];
  const base = { steps: USUAL_STEPS, routes: [feature] };
  const quick = draftRoute('quick', base);
  const question = draftRoute('question', base);
  const flow = { ...FLOW, routes: [feature, quick, question] };

  it('take the one you picked', () => {
    const game = play(flow).ask('Fix it', { route: 'quick-fix' });
    expect(game.get(12)).toMatchObject({ route: 'quick-fix', step: 'doing' });
    expect(game.start()).toEqual(['backend 12']);
    game.build(12).start();
    game.review(12, true);
    expect(game.look()).toEqual(['12 review merge']);
  });

  it('start with the agent you picked', () => {
    const choice = { route: 'quick-fix', agent: 'frontend' };
    expect(play(flow).ask('Fix it', choice).start()).toEqual(['frontend 12']);
    const wrong = { route: 'quick-fix', agent: 'reviewer' };
    expect(() => play(flow).ask('Fix it', wrong)).toThrow('does not start');
    expect(() => play(flow).ask('Fix it', { route: 'gone' })).toThrow(
      'not in Setup'
    );
  });

  it('let the first agent pick when you do not', () => {
    const pick = (next: string) => {
      const game = play(flow).ask('A wish');
      expect(game.get(12).route).toBe('');
      game.start();
      return game.finish(12, { job: 'spec', value: { ...SPEC, next } });
    };
    expect(pick('feature: todo/manager').start()).toEqual(['manager 12']);
    const small = pick('quick-fix: doing/frontend');
    expect(small.get(12).route).toBe('quick-fix');
    expect(small.start()).toEqual(['frontend 12']);
    expect(pick('question: done').look()).toEqual(['12 spec merge']);
  });

  it('end with an answer when nobody comes after', () => {
    const game = play(flow, false).ask('Why?', { route: 'question' });
    expect(game.start()).toEqual(['translator 12']);
    const value = { done: true, message: 'Because.' };
    game.finish(12, { job: 'task', value });
    expect(game.look()).toEqual(['12 done done']);
    expect(game.said).toEqual(['translator > you']);
  });
});

describe('a step of your own', () => {
  const steps = [
    ...USUAL_STEPS,
    ...[{ id: 'commit', name: 'Commit', kind: 'commit', share: 'split' }],
  ] as FlowSchema['steps'];
  const committer = { agent: 'delivery-guy', step: 'commit' };

  it('commits only after your yes', () => {
    const flow = wired({}, steps, [...TEAM.slice(2, 3), committer]);
    const game = play(flow, false).ask('Fix it');
    game.start();
    game.build(12);
    expect(game.look()).toEqual(['12 doing go']);
    expect(game.start()).toEqual([]);
    expect(game.pass(12).start()).toEqual(['delivery-guy 12']);
    const value = { done: true, message: 'Committed.', commit: 'fix: it' };
    game.finish(12, { job: 'commit', value });
    expect(game.look()).toEqual(['12 done done']);
  });

  const both = wired({}, steps, [
    ...TEAM.filter(({ agent }) => ['backend', 'reviewer'].includes(agent)),
    committer,
  ]);
  const without = (flow: FlowSchema, id: string) => ({
    ...flow,
    routes: flow.routes.map((route) => removeBlock(route, id)),
  });

  it('asks before a commit, also when the step before it is gone', () => {
    const game = play(both, false).ask('Fix it');
    game.start();
    game.build(12);
    expect(game.look()).toEqual(['12 review waiting']);
    const next = without(both, 'review/reviewer');
    game.change(next);
    expect(game.look()).toEqual(['12 commit go']);
    expect(game.get(12)).toMatchObject({
      agent: 'delivery-guy',
      next: 'commit/delivery-guy',
    });
    expect(play(next, false).load(game).pass(12).start()).toEqual([
      'delivery-guy 12',
    ]);
  });

  it('needs a new yes for a second commit', () => {
    const after = { id: 'after', name: 'After', kind: 'task' } as const;
    const order = [...steps, { ...after, share: 'split' as const }];
    const last = { agent: 'fixer', step: 'after' };
    const team = [...TEAM.slice(2, 3), committer, last];
    const flow = wired({ askAfter: ['doing', 'commit'] }, order, team);
    const game = play(flow, false).ask('Fix it');
    game.start();
    game.build(12).pass(12).start();
    const value = { done: true, message: 'Ok.', commit: 'fix: it' };
    game.finish(12, { job: 'commit', value });
    expect(game.look()).toEqual(['12 commit go']);
    game.tell(12, 'Wait, make it blue first');
    expect(game.start()).toEqual(['backend 12']);
    game.build(12);
    expect(game.look()).toEqual(['12 doing go']);
  });

  it('takes a no to a commit back to the builder', () => {
    const game = play(both, false).ask('Fix it');
    game.start();
    game.build(12).change(without(both, 'review/reviewer'));
    game.tell(12, 'Not yet, make it blue');
    expect(game.look()).toEqual(['12 doing waiting']);
    expect(game.get(12).note).toContain('make it blue');
  });

  it('asks when a step becomes a commit while a ticket waits there', () => {
    const game = play(both, false).ask('Fix it');
    game.start();
    game.build(12);
    const kind = 'commit' as const;
    const changed = steps.map((step) =>
      step.id === 'review' ? { ...step, kind } : step
    );
    game.change({ ...both, steps: changed });
    expect(game.look()).toEqual(['12 review go']);
  });

  it('asks before a commit that an agent picked', () => {
    const save: RouteSchema = {
      ...{ id: 'save', name: 'Save', about: '' },
      blocks: [committer],
      wires: [
        wire(START, 'commit/delivery-guy'),
        wire('commit/delivery-guy', DONE),
      ],
    };
    const flow = wired({}, steps);
    const all = { ...flow, routes: [...flow.routes, save] };
    const game = play(all, false).ask('Save it');
    game.start();
    const next = 'save: commit/delivery-guy';
    game.finish(12, { job: 'spec', value: { ...SPEC, next } });
    expect(game.look()).toEqual(['12 spec go']);
    // You sent this one to the committer yourself.
    const own = play(all, false).ask('Save it', { route: 'save' });
    expect(own.start()).toEqual(['delivery-guy 12']);
  });

  it('asks after "Go on" on unchanged work, and when it is sent back', () => {
    const last = { agent: 'reviewer', step: 'after' };
    const order: FlowSchema['steps'] = [
      ...steps,
      { id: 'after', name: 'After', kind: 'check', share: 'split' },
    ];
    const flow = wired({}, order, [...TEAM.slice(2, 3), committer, last]);
    const again = wire('after/reviewer', 'commit/delivery-guy', {
      when: 'failed',
    });
    const [route] = flow.routes as [RouteSchema];
    const game = play(flow, false).ask('Fix it');
    game.start();
    game.edit(12, { isBack: true }).build(12, true, true);
    expect(game.look()).toEqual(['12 doing limit']);
    expect(game.retry(12).start()).toEqual([]);
    expect(game.look()).toEqual(['12 commit go']);

    const value = { done: true, message: 'Ok.', commit: 'fix: it' };
    game.pass(12).start();
    const odd = { ...flow, routes: [{ ...route, wires: [again] }] };
    const back = play(odd, false).load(
      game.finish(12, { job: 'commit', value })
    );
    back.start();
    expect(back.review(12, false, true).start()).toEqual([]);
    expect(back.look()).toEqual(['12 commit go']);
  });

  it('waits until the other parts are not being built', () => {
    const game = play(wired({}, steps, [...TEAM.slice(1, 4), committer]));
    game.ask('A wish').start();
    game.split(12, part('backend'), part('frontend')).start();
    game.build(12).pass(12);
    expect(game.start()).toEqual([]);
    game.build(13);
    expect(game.start()).toEqual(['delivery-guy 12']);
  });

  it('takes over after the check fails, when a wire says so', () => {
    const fixer = { agent: 'fixer', step: 'commit' };
    const id = 'commit/fixer';
    const flow = {
      ...FLOW,
      steps: steps.map((step) =>
        step.id === 'commit' ? { ...step, kind: 'task' as const } : step
      ),
      routes: [
        {
          ...{ id: 'feature', name: 'Feature', about: '' },
          blocks: [TEAM[2], TEAM[4], fixer] as RouteSchema['blocks'],
          wires: [
            wire(START, 'doing/backend'),
            wire('doing/backend', 'review/reviewer'),
            wire('review/reviewer', DONE),
            wire('review/reviewer', id, { when: 'failed', most: 1 }),
            wire(id, 'review/reviewer'),
          ],
        },
      ],
    };
    const game = play(flow).ask('Fix it');
    game.start();
    game.build(12).start();
    game.review(12, false, true);
    expect(game.start()).toEqual(['fixer 12']);
    game.finish(12, { job: 'task', value: { done: true, message: 'Ok.' } });
    expect(game.start()).toEqual(['reviewer 12']);
    game.review(12, false, true);
    expect(game.get(12).need).toBe('rounds');
  });
});

describe('a team that never agrees', () => {
  const CHECKS = [{ text: 'It works', state: 'open' as const }];
  const loop = (flow: FlowSchema, check: boolean) => {
    const game = play(flow).ask('Fix it').edit(12, { checks: CHECKS });
    let count = 0;
    while (count < 99) {
      const [next] = game.start();
      if (!next) break;
      count += 1;
      if (next.startsWith('reviewer')) game.review(12, false, check);
      else game.build(12);
    }
    return { ...game.get(12), count };
  };
  const small = only('doing', 'review');

  it('stops when a wire was used often enough', () => {
    expect(loop(small, true)).toMatchObject({ count: 6, need: 'rounds' });
  });
  it('stops when the same check fails twice in a row', () => {
    const { count, need, problem } = loop(small, false);
    expect([count, need]).toEqual([4, 'limit']);
    expect(problem).toContain('failed twice in a row');
  });
  it('stops after so many agent runs, whatever the wires say', () => {
    const flow = {
      ...wired({ rounds: 9 }, USUAL_STEPS, [...BUILDERS, ...TEAM.slice(4)]),
      mostRuns: 5,
    };
    const { count, need, problem } = loop(flow, true);
    expect([count, need]).toEqual([5, 'limit']);
    expect(problem).toContain('5 agent runs');
  });

  it('goes on after your yes, with as much again', () => {
    const flow = { ...wired({ rounds: 9 }), mostRuns: 3 };
    const game = play({ ...flow, routes: small.routes }).ask('Fix it');
    game.start();
    game.build(12).start();
    game.review(12, false, true).start();
    game.build(12);
    expect(game.start()).toEqual([]);
    expect(game.get(12)).toMatchObject({ need: 'limit', step: 'review' });
    expect(game.retry(12).start()).toEqual(['reviewer 12']);
    expect(game.get(12)).toMatchObject({ runCount: 4, runsFrom: 3 });
  });

  it('stops when it was sent back and nothing changed', () => {
    const game = play(small).ask('Fix it');
    game.start();
    game.build(12, true, true).start();
    game.review(12, false, true).start();
    game.build(12, true, true);
    expect(game.get(12)).toMatchObject({ need: 'limit', step: 'doing' });
    expect(game.get(12).problem).toContain('Nothing changed');
    game.tell(12, 'Really change it');
    expect(game.start()).toEqual(['backend 12']);
    expect(game.build(12, true, true).start()).toEqual(['reviewer 12']);
  });

  it('gives your words to the builder when a check keeps failing', () => {
    const game = play(small).ask('Fix it').edit(12, { checks: CHECKS });
    game.start();
    game.build(12).start();
    game.review(12, false).start();
    game.build(12).start();
    expect(game.review(12, false).look()).toEqual(['12 review limit']);
    game.tell(12, 'Skip that');
    expect(game.start()).toEqual(['backend 12']);
    expect(game.get(12).note).toContain('Skip that');
  });

  it('stops when its tokens are used up', () => {
    const game = play(small).ask('Fix it');
    game.edit(12, { tokens: 1_000_000 });
    expect(game.start()).toEqual([]);
    expect(game.get(12)).toMatchObject({ need: 'limit', step: 'doing' });
    expect(game.retry(12).start()).toEqual(['backend 12']);
  });

  it('does not get more tokens by splitting', () => {
    const game = play().ask('A wish').edit(12, { step: 'todo', tokens: 1000 });
    game.start();
    game.split(12, part('backend'), part('frontend'));
    expect(game.get(13).tokens).toBe(1000);
    game.edit(13, { tokens: 1_000_000 });
    expect(game.start()).toEqual(['backend 12']);
    expect(game.look()).toEqual(['12 doing working', '13 doing limit']);
  });

  it('only counts your own yes', () => {
    const game = play(small).ask('Fix it').edit(12, { tokens: 900_000 });
    game.start();
    game.build(12).start();
    game.review(12, true);
    const late = passOn(game.save(), 12, 'Ann says to you: hi', true);
    const [ticket] = late.tickets;
    expect(ticket).toMatchObject({ step: 'doing', state: 'waiting' });
    expect(ticket).toMatchObject({ tokensFrom: 0, runsFrom: 0 });
  });

  it('does not get more runs by splitting', () => {
    const flow = { ...FLOW, mostRuns: 3 };
    const game = play(flow).ask('A wish');
    game.start();
    game.spec(12).start();
    game.split(12, part('backend'), part('frontend'));
    expect(game.start()).toEqual(['backend 12', 'frontend 13']);
    game.build(12).build(13);
    expect(game.start()).toEqual([]);
    expect(game.look()).toEqual(['12 review limit', '13 review limit']);
  });
});
