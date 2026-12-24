import { describe, expect, it } from 'vitest';

import { describeMissed } from './describeMissed';
import { readMissed } from './readMissed';

describe('readMissed', () => {
  it('shows as one step what Claude was told', () => {
    const item = { id: 'c', kind: 'claude', text: 'Fixed.' } as const;
    const text = describeMissed([item], 'last');
    expect(readMissed('u', text)).toMatchObject([
      {
        id: 'u-missed',
        kind: 'step',
        state: 'done',
        output: expect.stringMatching(/^This .*Claude: Fixed\.$/s),
      },
    ]);
  });
  it('is nothing for other words', () => {
    expect(readMissed('u', 'Hello')).toEqual([]);
    expect(readMissed('u')).toEqual([]);
    const quoted = `See ${describeMissed([{ id: 'c', kind: 'claude', text: 'Hi' }], '')}`;
    expect(readMissed('u', quoted)).toEqual([]);
  });
});
