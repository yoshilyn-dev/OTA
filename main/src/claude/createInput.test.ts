import { describe, expect, it } from 'vitest';

import { createInput } from './createInput';

const make = (text: string) => ({ id: 'a', text, images: [], missed: '' });

describe('createInput', () => {
  it('hands over messages in order, then ends when closed', async () => {
    const input = createInput();
    const read: unknown[] = [];
    const reading = (async () => {
      for await (const { message } of input.messages)
        read.push(message.content);
    })();
    input.push(make('one'));
    await Promise.resolve();
    input.push(make('two'));
    input.close();
    await reading;
    expect(read).toEqual(['one', 'two']);
  });

  it('puts pictures before your words, and what Claude missed first', async () => {
    const input = createInput();
    const images = [{ type: 'image/png' as const, data: 'AAAA' }];
    input.push({ ...make('See?'), images, missed: 'Before.' });
    input.close();
    const { value } = await input.messages.next();
    expect(value?.uuid).toBe('a');
    expect(value?.message.content).toMatchObject([
      { type: 'text', text: 'Before.' },
      { type: 'image', source: { media_type: 'image/png', data: 'AAAA' } },
      { type: 'text', text: 'See?' },
    ]);
  });
});
