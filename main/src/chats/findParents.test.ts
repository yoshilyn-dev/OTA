import { describe, expect, it } from 'vitest';

import { findParents } from './findParents';

const line = (uuid: string, parentUuid: string | null, rest = {}) => ({
  type: 'user',
  uuid,
  parentUuid,
  ...rest,
});

describe('findParents', () => {
  it('goes back to the start, also past what was summarised', () => {
    const lines = [
      line('a', null),
      line('b', 'a'),
      line('other', 'a'),
      line('summary', null, { logicalParentUuid: 'b' }),
    ];
    expect([...findParents(lines, ['summary'])]).toEqual(['summary', 'b', 'a']);
  });
  it('ends when lines are missing, or go in a circle', () => {
    expect([...findParents([line('a', 'gone')], ['a'])]).toEqual(['a', 'gone']);
    const circle = [line('a', 'b'), line('b', 'a')];
    expect(findParents(circle, ['a']).size).toBe(2);
  });
});
