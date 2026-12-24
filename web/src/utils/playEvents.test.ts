import { describe, expect, it } from 'vitest';

import { playEvents } from './playEvents';

import type { OfficeEvent, RequestResult } from '~shared/contract';

const read: RequestResult['readChat'] = {
  chat: {
    id: 'a',
    project: 'D:\\office',
    title: 'Hello',
    items: [],
    live: 'One',
    busy: true,
    asks: [],
    running: null,
    plan: false,
  },
  seq: 5,
};
const text = (seq: number, words: string, chatId = 'a'): OfficeEvent => ({
  seq,
  chatId,
  kind: 'text',
  data: { text: words },
});

describe('playEvents', () => {
  it('adds what came later and remembers how far it is', () => {
    const next = playEvents(read, [text(6, ' two'), text(7, ' three')]);
    expect(next.chat.live).toBe('One two three');
    expect(next.seq).toBe(7);
  });
  it('skips what is already in it and what belongs to another chat', () => {
    const next = playEvents(read, [text(5, 'One'), text(6, 'No', 'b')]);
    expect(next).toEqual(read);
  });
});
