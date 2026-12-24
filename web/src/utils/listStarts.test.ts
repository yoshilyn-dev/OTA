import { expect, it } from 'vitest';

import { listStarts } from './listStarts';

import { addBlock } from '~shared/routes/addBlock';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

it('lists everybody a new ticket can go to', () => {
  const empty = draftRoute('empty', { steps, routes: [] });
  expect(listStarts(empty)).toEqual([]);
  const route = ['backend', 'frontend'].reduce(
    (now, agent) => addBlock(now, { step: 'doing', agent }, steps),
    empty
  );
  expect(listStarts(route)).toEqual(['backend', 'frontend']);
});
