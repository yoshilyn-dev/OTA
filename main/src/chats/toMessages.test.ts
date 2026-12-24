import { describe, expect, it } from 'vitest';

import { toMessages } from './toMessages';

const queued = {
  type: 'attachment',
  uuid: 'q',
  attachment: { type: 'queued_command', commandMode: 'prompt', prompt: 'Wait' },
};

describe('toMessages', () => {
  it('keeps what you and Claude said', () => {
    const line = { type: 'user', uuid: 'a', isMeta: true };
    expect(toMessages(line)).toMatchObject([{ uuid: 'a', is_meta: true }]);
  });
  it('finds what you typed while Claude was busy', () => {
    expect(toMessages(queued)).toMatchObject([
      { type: 'user', uuid: 'q', message: { content: 'Wait' } },
    ]);
    const sent = { ...queued.attachment, source_uuid: 'sent' };
    expect(toMessages({ ...queued, attachment: sent })).toMatchObject([
      { uuid: 'sent' },
    ]);
    const attachment = { ...queued.attachment, isMeta: true };
    expect(toMessages({ ...queued, attachment })).toMatchObject([
      { is_meta: true },
    ]);
  });
  it.each([
    ['a helper', { type: 'user', isSidechain: true }],
    [
      'a finished job',
      {
        ...queued,
        attachment: { ...queued.attachment, commandMode: 'task-notification' },
      },
    ],
    ['anything else', { type: 'attachment', attachment: { type: 'file' } }],
  ])('leaves out %s', (_, line) => {
    expect(toMessages(line)).toEqual([]);
  });
});
