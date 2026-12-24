import { expect, it } from 'vitest';

import { putRoute } from './putRoute';

import type { FlowSchema } from '~shared/board';

it('changes one route and leaves the others alone', () => {
  const [a, b] = ['a', 'b'].map((id) => ({
    id,
    name: id,
    about: '',
    blocks: [],
    wires: [],
  }));
  if (!a || !b) return;
  const flow = { routes: [a, b], atOnce: 2 } as unknown as FlowSchema;
  const next = { ...b, name: 'New' };
  expect(putRoute(flow, next)).toEqual({ routes: [a, next], atOnce: 2 });
});
