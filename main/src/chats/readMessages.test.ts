import { expect, it } from 'vitest';

import { readMessages } from './readMessages';

import type { ChatItem } from '~shared/contract';

const step: ChatItem = {
  id: 'old',
  kind: 'step',
  label: 'Read',
  detail: 'a.ts',
  state: 'running',
};
const message = (type: string, block: object) => ({
  type,
  uuid: 'u',
  message: { content: [block] },
});

it('finishes steps of this row, and older ones', () => {
  const messages = [
    message('assistant', { type: 'tool_use', id: 'new', name: 'Read' }),
    message('user', { type: 'tool_result', tool_use_id: 'new' }),
    message('user', { type: 'tool_result', tool_use_id: 'old' }),
  ];
  const older = new Map([[step.id, step]]);
  expect(readMessages(messages, 'D:\\shop', older)).toMatchObject([
    { id: 'new', state: 'done' },
    { id: 'old', state: 'done' },
  ]);
  expect(readMessages(messages, 'D:\\shop')).toHaveLength(1);
});
