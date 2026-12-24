import { describe, expect, it } from 'vitest';

import { filterSaid } from './filterSaid';

import type { SaidSchema } from '~shared/board';

const say = (
  id: string,
  from: string,
  to: string | null,
  ticket: number | null
): SaidSchema => ({ id, at: 0, from, to, ticket, text: '' });

describe('filterSaid', () => {
  const said = [
    say('a', 'you', 'translator', null),
    say('b', 'translator', 'backend', 12),
    say('c', 'backend', null, 13),
  ];
  const ids = (selected: Parameters<typeof filterSaid>[1]) =>
    filterSaid(said, selected).map(({ id }) => id);

  it('keeps everything while nothing is selected', () => {
    expect(ids(null)).toEqual(['a', 'b', 'c']);
  });
  it('follows one ticket', () => {
    expect(ids({ kind: 'ticket', id: 12 })).toEqual(['b']);
  });
  it('follows one agent, speaking or spoken to', () => {
    expect(ids({ kind: 'agent', name: 'backend' })).toEqual(['b', 'c']);
  });
});
