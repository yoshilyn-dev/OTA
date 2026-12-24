import { describe, expect, it } from 'vitest';

import { findBranch } from './findBranch';
import type { SavedLine } from './readLines';

const line = (uuid: string, parentUuid: string | null): SavedLine => ({
  type: 'user',
  uuid,
  parentUuid,
});
const mark = (leafUuid: string) => ({ type: 'last-prompt', leafUuid });
const branch = (...lines: SavedLine[]) => [...findBranch(lines)].toReversed();

describe('findBranch', () => {
  const start = line('start', null);
  const app = line('app', 'start');
  const terminal = line('terminal', 'start');

  // Each of these was tried with a real Claude, version 2.1.357.
  it('goes to the mark, also when another window wrote last', () => {
    expect(branch(start, app, terminal, mark('app'))).toEqual(['start', 'app']);
    expect(branch(start, terminal, mark('terminal'), app)).toEqual([
      'start',
      'terminal',
    ]);
  });
  it('goes on to the last line if that came after the mark', () => {
    expect(branch(start, app, terminal, mark('start'))).toEqual([
      'start',
      'terminal',
    ]);
    const more = line('more', 'app');
    expect(branch(start, app, mark('app'), more)).toContain('more');
  });
  it('stops at the mark if another window wrote last', () => {
    const more = line('more', 'app');
    expect(branch(start, app, mark('app'), more, terminal)).toEqual([
      'start',
      'app',
    ]);
  });
  it('goes to the last line without a mark it knows', () => {
    expect(branch(start, app, terminal)).toEqual(['start', 'terminal']);
    expect(branch(start, app, terminal, mark('gone'))).toEqual([
      'start',
      'terminal',
    ]);
  });
  it('does not take a helper for the last line', () => {
    const helper = { ...line('helper', null), isSidechain: true };
    expect(branch(start, app, helper)).toEqual(['start', 'app']);
  });
  it('knows what was summarised', () => {
    const summary = { ...line('summary', null), logicalParentUuid: 'app' };
    expect(branch(start, app, summary)).toEqual(['start', 'app', 'summary']);
  });
  it('is empty for a chat without lines', () => {
    expect(branch()).toEqual([]);
  });
});
