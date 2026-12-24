import { describe, expect, it } from 'vitest';

import { describeMissed } from './describeMissed';
import { findUntold } from './findUntold';
import type { SavedLine } from './readLines';

const line = (
  uuid: string,
  parentUuid: string | null,
  entrypoint: string,
  content: unknown = ''
): SavedLine => {
  const message = { content };
  return { type: 'user', uuid, parentUuid, entrypoint, message };
};
const untold = (...lines: SavedLine[]) =>
  findUntold(lines).map(({ uuid }) => uuid);
const tell = (until: string) => [
  {
    type: 'text',
    text: describeMissed([{ id: 'c', kind: 'claude', text: 'Hi' }], until),
  },
  { type: 'text', text: 'Next' },
];

describe('findUntold', () => {
  const start = line('start', null, 'sdk-ts');

  it('finds nothing in a chat that went on in one line', () => {
    const terminal = line('terminal', 'start', 'cli');
    expect(untold(start, terminal)).toEqual([]);
    expect(untold(start, terminal, line('a', 'terminal', 'sdk-ts'))).toEqual(
      []
    );
  });
  it('finds what Claude was not told yet', () => {
    const lines = [
      start,
      line('app', 'start', 'sdk-ts'),
      line('terminal', 'start', 'cli'),
      line('told', 'app', 'sdk-ts', tell('terminal')),
    ];
    expect(untold(...lines)).toEqual([]);
    const later = line('later', 'terminal', 'cli');
    const mark = { type: 'last-prompt', leafUuid: 'told' };
    expect(untold(...lines, later, mark)).toEqual(['later']);
  });
  it('goes by the line it was told, not by when that was saved', () => {
    expect(
      untold(
        start,
        line('app', 'start', 'sdk-ts'),
        line('terminal', 'start', 'cli'),
        line('later', 'terminal', 'cli'),
        line('told', 'app', 'sdk-ts', tell('terminal'))
      )
    ).toEqual(['later']);
  });
  it('does not take a mention of it for being told', () => {
    const result = { type: 'tool_result', content: tell('terminal') };
    expect(
      untold(
        start,
        line('terminal', 'start', 'cli'),
        line('app', 'start', 'sdk-ts', [result])
      )
    ).toEqual(['terminal']);
  });
  it('knows that the other window was told nothing', () => {
    expect(
      untold(
        start,
        line('app', 'start', 'sdk-ts'),
        line('terminal', 'start', 'cli'),
        line('told', 'app', 'sdk-ts', tell('terminal')),
        { type: 'last-prompt', leafUuid: 'terminal' }
      )
    ).toEqual(['app', 'told']);
  });
});
