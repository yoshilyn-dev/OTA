import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from 'vitest';

import { createTokenCount } from './createTokenCount';

const part = (id: string, read: number, saved: number, written: number) => {
  const usage = {
    input_tokens: read,
    cache_creation_input_tokens: saved,
    cache_read_input_tokens: 90_000,
    output_tokens: written,
  };
  return { type: 'assistant', message: { id, usage } } as SDKMessage;
};
const end = (output_tokens: number) =>
  ({
    type: 'stream_event',
    event: { type: 'message_delta', usage: { output_tokens } },
  }) as SDKMessage;

describe('createTokenCount', () => {
  it('counts what is new, once per message', () => {
    const count = createTokenCount();
    expect(count(part('a', 10, 500, 1))).toBe(511);
    expect(count(part('a', 10, 500, 1))).toBe(511);
    expect(count(end(200))).toBe(710);
    expect(count(part('b', 5, 100, 1))).toBe(816);
    expect(count(end(50))).toBe(865);
    expect(count({ type: 'user' } as SDKMessage)).toBe(865);
  });
});
