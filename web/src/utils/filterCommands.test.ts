import { describe, expect, it } from 'vitest';

import { filterCommands } from './filterCommands';

const COMMANDS = ['compact', 'code-review', 'review', 'init'].map((name) => ({
  name,
  about: '',
  hint: '',
}));
const names = (text: string) =>
  filterCommands(COMMANDS, text).map(({ name }) => name);

describe('filterCommands', () => {
  it('lists everything after a bare slash', () => {
    expect(names('/')).toHaveLength(4);
  });
  it('puts names that start with it before names that contain it', () => {
    expect(names('/RE')).toEqual(['review', 'code-review']);
  });
  it('stops once the name is finished or the message is something else', () => {
    expect(names('/review now')).toEqual([]);
    expect(names('and/or')).toEqual([]);
    expect(names('')).toEqual([]);
  });
});
