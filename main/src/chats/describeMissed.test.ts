import { describe, expect, it } from 'vitest';

import { describeMissed } from './describeMissed';
import { readMissed } from './readMissed';

import type { ChatItem } from '~shared/contract';

const tell = (items: ChatItem[]) => describeMissed(items, 'last');
const you = (text: string, images = 0): ChatItem => ({
  id: 'y',
  kind: 'you',
  text,
  images,
});
const note: ChatItem = { id: 'n', kind: 'note', text: 'Stopped.' };

describe('describeMissed', () => {
  it('tells what was said and done', () => {
    const text = tell([
      you('Fix it'),
      {
        id: 's',
        kind: 'step',
        label: 'Edit',
        detail: 'a.ts',
        state: 'done',
        output: 'Long',
      },
      { id: 'c', kind: 'claude', text: 'Fixed.' },
      note,
      you('', 1),
    ]);
    expect(text).toContain(
      'User: Fix it\n\nClaude used a tool: Edit a.ts\n\nClaude: Fixed.\n\nUser: (a picture)\n</'
    );
    expect(text).not.toContain('Long');
  });
  it('leaves out that another Claude was told something', () => {
    const missed = tell([you('Fix it')]);
    expect(tell(readMissed('u', missed))).toBe('');
  });
  it('says nothing about nothing', () => {
    expect(tell([])).toBe('');
    expect(tell([note])).toBe('');
  });
  it('keeps the end of a long part, and says so', () => {
    const text = tell([you('x'.repeat(40_000)), you('The end')]);
    expect(text.length).toBeLessThan(31_000);
    expect(text).toContain('The start is left out.');
    expect(text).toContain('The end');
  });
});
