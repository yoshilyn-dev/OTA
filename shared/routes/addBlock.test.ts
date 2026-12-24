import { describe, expect, it } from 'vitest';

import type { StepSchema } from '../board';
import { USUAL_STEPS } from '../steps';

import { addBlock } from './addBlock';
import { cutCircles } from './cutCircles';
import { draftRoute } from './draftRoute';
import { listProblems } from './listProblems';

const steps: StepSchema[] = [
  ...USUAL_STEPS,
  { id: 'commit', name: 'Commit', kind: 'commit', share: 'split' },
];
const build = (...ids: string[]) =>
  ids.reduce(
    (route, id) => {
      const [step = '', agent = ''] = id.split('/');
      return addBlock(route, { step, agent }, steps);
    },
    draftRoute('empty', { steps, routes: [] })
  );
const list = (route: ReturnType<typeof build>) =>
  route.wires.map(({ from, to, when, ask }) =>
    [from, when === 'failed' ? 'back to' : 'to', to, ask ? '?' : '']
      .join(' ')
      .trim()
  );

describe('addBlock', () => {
  it('starts with you and ends with done', () => {
    expect(list(build('doing/ann'))).toEqual([
      'start to doing/ann',
      'doing/ann to done',
    ]);
  });
  it('fits somebody in where their column is, in any order', () => {
    expect(list(build('review/bob', 'doing/ann')).sort()).toEqual([
      'doing/ann to review/bob',
      'review/bob back to doing/ann',
      'review/bob to done',
      'start to doing/ann',
    ]);
  });
  it('wires a second one like the first', () => {
    const route = build('doing/ann', 'review/bob', 'doing/eve');
    expect(list(route)).toContain('start to doing/eve');
    expect(list(route)).toContain('doing/eve to review/bob');
    expect(list(route)).toContain('review/bob back to doing/eve');
    expect(listProblems(route, steps)).toEqual([]);
  });
  it('asks you before anything is committed', () => {
    const route = build('doing/ann', 'review/bob', 'commit/dan');
    expect(list(route)).toContain('review/bob to commit/dan ?');
    expect(list(route)).toContain('commit/dan to done');
    expect(listProblems(route, steps)).toEqual([]);
  });
  it('keeps the question when somebody is put behind it', () => {
    const route = build('spec/ann', 'doing/bob');
    const asked = {
      ...route,
      wires: route.wires.map((wire) => ({
        ...wire,
        ask: wire.from === 'spec/ann',
      })),
    };
    const more = addBlock(asked, { step: 'todo', agent: 'max' }, steps);
    expect(list(more)).toContain('spec/ann to todo/max ?');
    expect(list(more)).toContain('todo/max to doing/bob');
  });
  it('makes no circle when work runs against the columns', () => {
    const route = build('todo/max', 'doing/ann', 'review/bob');
    const [spec, todo, doing, review, commit] = steps as [
      ...[StepSchema, StepSchema, StepSchema, StepSchema, StepSchema],
    ];
    const extra: StepSchema = { ...doing, id: 'extra', kind: 'task' };
    const moved = [spec, todo, review, extra, doing, commit];
    const more = addBlock(route, { step: 'extra', agent: 'eve' }, moved);
    expect(cutCircles(more.wires)).toEqual(more.wires);
    expect(listProblems(more, moved)).toEqual([]);
    expect(list(more)).toContain('todo/max to extra/eve');
    expect(list(more)).toContain('extra/eve to doing/ann');
    expect(list(more)).toContain('review/bob to done');
  });
  it('adds nobody twice', () => {
    const route = build('doing/ann');
    expect(addBlock(route, { step: 'doing', agent: 'ann' }, steps)).toBe(route);
  });
});
