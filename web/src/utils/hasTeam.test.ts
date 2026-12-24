import { expect, it } from 'vitest';

import { hasTeam } from './hasTeam';

it('needs one agent on one route', () => {
  const empty = { id: 'a', name: 'A', about: '', blocks: [], wires: [] };
  const blocks = [{ step: 'doing', agent: 'backend' }];
  expect(hasTeam({ routes: [] })).toBe(false);
  expect(hasTeam({ routes: [empty] })).toBe(false);
  expect(hasTeam({ routes: [empty, { ...empty, blocks }] })).toBe(true);
});
