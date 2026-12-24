import { expect, it } from 'vitest';

import { USUAL_STEPS } from '../steps';

import { addBlock } from './addBlock';
import { draftRoute } from './draftRoute';
import { toBlockId } from './toBlockId';

const steps = USUAL_STEPS;
const team = ['spec', 'todo', 'doing', 'review'].reduce(
  (route, step) => addBlock(route, { step, agent: 'ann' }, steps),
  draftRoute('empty', { steps, routes: [] })
);
const draft = (kind: Parameters<typeof draftRoute>[0]) =>
  draftRoute(kind, { steps, routes: [{ ...team, id: 'quick-fix' }] });

it('starts from the people of your first route', () => {
  const quick = draft('quick');
  expect(quick.blocks.map(toBlockId)).toEqual(['doing/ann', 'review/ann']);
  expect(quick.id).not.toBe('quick-fix');
  expect(draft('question').blocks.map(toBlockId)).toEqual(['spec/ann']);
  expect(draft('empty')).toMatchObject({ blocks: [], wires: [] });
});
