import { describe, expect, it } from 'vitest';

import {
  addRequest,
  moveOn,
  pass,
  pickNext,
  retry,
  takeResult,
  tell,
} from './flow';
import type { Result, ResultOf } from './results';
import type { SavedBoard } from './savedBoard';

import type { FlowSchema } from '~shared/board';

type Work = Pick<SavedBoard, 'tickets' | 'nextId' | 'requests'>;

const FLOW: FlowSchema = {
  places: [
    { agent: 'translator', step: 'spec' },
    { agent: 'manager', step: 'todo' },
    { agent: 'backend', step: 'doing' },
    { agent: 'frontend', step: 'doing' },
    { agent: 'reviewer', step: 'review' },
  ],
  mascots: {},
  share: 'split',
  askAfter: [],
  rounds: 2,
  atOnce: 5,
  pauseAt: 80,
  bring: [],
};
const EMPTY: Work = { tickets: [], nextId: 12, requests: {} };
const only = (...steps: string[]) => ({
  ...FLOW,
  places: FLOW.places.filter(({ step }) => steps.includes(step)),
});

const SPEC: ResultOf<'spec'> = {
  title: 'Grades file',
  spec: 'The spec',
  checks: ['It downloads'],
  message: 'Ready.',
};
const part = (agent: string, after: number[] = [], files: string[] = []) => ({
  title: `Part of ${agent}`,
  agent,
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
    ask: (wish: string) => {
      work = addRequest(flow, work, wish);
      return game;
    },
    start: (most = 9) => {
      const started: string[] = [];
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
                  runs: [...each.runs, { agent, step: each.step, chatId: '' }],
                }
              : each
          ),
        };
      }
      return started;
    },
    finish: (id: number, result: Result) => {
      const moved = takeResult(flow, work, id, result, copies);
      work = moved.work;
      said.push(...moved.said.map(({ from, to }) => `${from} > ${to}`));
      return game;
    },
    spec: (id: number) => game.finish(id, { step: 'spec', value: SPEC }),
    split: (id: number, ...tickets: ReturnType<typeof part>[]) =>
      game.finish(id, {
        step: 'todo',
        value: { tickets, commit: 'feat: grades' },
      }),
    build: (id: number, done = true) =>
      game.finish(id, { step: 'doing', value: { done, message: 'Built.' } }),
    review: (id: number, passed: boolean) =>
      game.finish(id, {
        step: 'review',
        value: { passed, checks: [passed], message: 'Looked at it.' },
      }),
    pass: (id: number) => {
      work = pass(flow, work, id, copies);
      return game;
    },
    retry: (id: number) => {
      work = retry(work, id);
      return game;
    },
    change: (next: FlowSchema) => {
      work = moveOn(next, work, copies);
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
    expect(game.look()).toEqual(['12 review merge']);
    expect(() => play(only('spec')).ask('Fix it')).toThrow('In progress');
  });

  it('is done right away when there is nothing to merge', () => {
    const game = play(only('doing'), false).ask('Fix it');
    game.start();
    expect(game.build(12).look()).toEqual(['12 done done']);
  });

  it('waits for your yes where you want to be asked', () => {
    const flow: FlowSchema = { ...FLOW, askAfter: ['spec', 'todo'] };
    const game = play(flow).ask('A wish');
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
    game.review(12, false);
    expect(game.look()).toEqual(['12 doing waiting', '13 review working']);
    expect(game.start()).toEqual([]);
    game.review(13, true);
    expect(game.get(12)).toMatchObject({
      agent: 'backend',
      rounds: 1,
      note: 'Reviewer sent it back: Looked at it.',
      checks: [{ state: 'failed' }],
    });
    expect(game.start()).toEqual(['backend 12']);
    game.build(12);
    expect(game.start()).toEqual(['reviewer 12']);
    game.review(12, false).start();
    game.build(12).start();
    game.review(12, false);
    expect(game.get(12)).toMatchObject({ need: 'rounds', rounds: 2 });
    game.retry(12);
    expect(game.get(12).note).toBe('The review still failed: Looked at it.');
    game.start();
    game.build(12).start();
    game.review(12, false).pass(12);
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
    const flow: FlowSchema = { ...FLOW, share: 'turns' };
    const game = play(flow).ask('A wish');
    game.start();
    game.spec(12).start();
    game.split(12, part('frontend'), part('frontend'), part('frontend'));
    expect(game.start(2)).toEqual(['backend 12', 'frontend 13']);
    game.build(13);
    expect(game.start()).toEqual(['frontend 14']);
  });
  it('takes one more when everybody is busy', () => {
    const game = play({ ...FLOW, share: 'turns' }).ask('A wish');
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
  it('never skips the building', () => {
    const game = play().ask('A wish').change(only('review'));
    expect(game.look()).toEqual(['12 doing waiting']);
    game.change(only('review'));
    expect(game.look()).toEqual(['12 doing stuck']);
    expect(game.get(12).problem).toContain('Nobody is on In progress');
    expect(game.retry(12).start()).toEqual(['backend 12']);
  });
});

describe('several requests', () => {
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
    const game = play({ ...FLOW, askAfter: ['spec'] })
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
