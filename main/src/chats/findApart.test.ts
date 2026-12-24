import { describe, expect, it } from 'vitest';

import { findApart } from './findApart';

const line = (
  uuid: string,
  parentUuid: string | null,
  entrypoint: string,
  rest = {}
) => ({ type: 'user', uuid, parentUuid, entrypoint, ...rest });
const start = line('start', null, 'sdk-ts');

describe('findApart', () => {
  const apart = (lines: ReturnType<typeof line>[], known: string[]) =>
    findApart(lines, new Set(known)).map(({ uuid }) => uuid);
  const split = [
    start,
    line('app', 'start', 'sdk-ts'),
    line('terminal', 'start', 'cli'),
    line('app 2', 'app', 'sdk-ts'),
    line('terminal 2', 'terminal', 'cli'),
  ];

  it('finds what the other window said, from both sides', () => {
    expect(apart(split, ['start', 'app', 'app 2'])).toEqual([
      'terminal',
      'terminal 2',
    ]);
    expect(apart(split, ['start', 'terminal', 'terminal 2'])).toEqual([
      'app',
      'app 2',
    ]);
  });
  it('finds what was said after a mark', () => {
    expect(apart(split, ['start', 'app'])).toEqual([
      'terminal',
      'app 2',
      'terminal 2',
    ]);
  });
  it('leaves out what you took back, and steps that ran side by side', () => {
    const lines = [
      start,
      line('back', 'start', 'sdk-ts'),
      line('back 2', 'back', 'sdk-ts'),
      line('again', 'start', 'sdk-ts'),
    ];
    expect(apart(lines, ['start', 'again'])).toEqual([]);
  });
  it('goes past what was summarised', () => {
    const summary = line('summary', null, 'cli', {
      logicalParentUuid: 'terminal 2',
    });
    const known = ['start', 'terminal', 'terminal 2', 'summary'];
    expect(apart([...split, summary], known)).toEqual(['app', 'app 2']);
  });
});
