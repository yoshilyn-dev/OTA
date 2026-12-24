import { expect, it } from 'vitest';

import { keepSelected, type SetupSelected } from './keepSelected';

import { addBlock } from '~shared/routes/addBlock';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

const route = addBlock(
  draftRoute('empty', { steps, routes: [] }),
  { step: 'doing', agent: 'bob' },
  steps
);
const keep = (selected: SetupSelected) =>
  keepSelected(selected, { steps }, route);

it('forgets a step and a wire that are gone', () => {
  const wire = { kind: 'wire', from: 'start', to: 'doing/bob' } as const;
  expect(keep(wire)).toBe(wire);
  expect(keep({ ...wire, to: 'done' })).toBeNull();
  expect(keep({ kind: 'step', id: 'spec' })).not.toBeNull();
  expect(keep({ kind: 'step', id: 'gone' })).toBeNull();
});
it('leaves an agent to the list of agents', () => {
  const agent = { kind: 'agent', name: 'anybody' } as const;
  expect(keep(agent)).toBe(agent);
  expect(keep(null)).toBeNull();
});
