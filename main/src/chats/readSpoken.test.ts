import { describe, expect, it } from 'vitest';

import type { SavedLine } from './readLines';
import { readSpoken } from './readSpoken';

const NOON = '2026-12-25T12:00:00.000Z';
const line = (
  uuid: string,
  block: object,
  more: Partial<SavedLine> = {}
): SavedLine => ({
  type: 'assistant',
  uuid,
  timestamp: NOON,
  message: { content: [block] },
  ...more,
});
const text = (words: string) => ({ type: 'text', text: words });

describe('readSpoken', () => {
  it('keeps what the agent said, with its time', () => {
    expect(readSpoken([line('a', text('Done.'))])).toEqual([
      { id: 'a-0', at: Date.parse(NOON), text: 'Done.' },
    ]);
  });
  it('leaves out its steps, and what it was told', () => {
    const lines = [
      line('a', { type: 'tool_use', id: 't', name: 'Read', input: {} }),
      line('b', text('Build this'), { type: 'user' }),
      line('c', text('A helper'), { isSidechain: true }),
    ];
    expect(readSpoken(lines)).toEqual([]);
  });
  it('leaves out words without a time', () => {
    const lines = [
      line('a', text('When?'), { timestamp: undefined }),
      line('b', text('When?'), { timestamp: 'soon' }),
    ];
    expect(readSpoken(lines)).toEqual([]);
  });
  it('gives a line that was saved twice only once', () => {
    const twice = line('a', text('Done.'));
    expect(readSpoken([twice, twice])).toHaveLength(1);
  });
});
