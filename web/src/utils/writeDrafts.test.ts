import { describe, expect, it } from 'vitest';

import { EMPTY_DRAFT, readDrafts } from './readDrafts';
import { writeDrafts } from './writeDrafts';

describe('writeDrafts', () => {
  it('can be read again, without pictures and empty drafts', () => {
    const picture = {
      id: 'p',
      name: 'p',
      type: 'image/png',
      data: '',
    } as const;
    const ticketHow = { model: 'opus', effort: null };
    const drafts = new Map([
      ['a', { ...EMPTY_DRAFT, text: 'Hello', ticketHow, pictures: [picture] }],
      ['b', { ...EMPTY_DRAFT, problem: 'No.' }],
    ]);
    expect(readDrafts(writeDrafts(drafts))).toEqual(
      new Map([['a', { ...EMPTY_DRAFT, text: 'Hello', ticketHow }]])
    );
  });
  it('starts empty when nothing useful was saved', () => {
    expect(readDrafts(null).size).toBe(0);
    expect(readDrafts('{oops').size).toBe(0);
  });
});
