import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';

/** Adds up what is new. What Claude reads again from its cache hardly counts. */
export const createTokenCount = () => {
  const counts = new Map<string, { read: number; written: number }>();
  let last = '';
  let all = 0;

  return (message: SDKMessage): number => {
    if (message.type === 'assistant') {
      const { id, usage } = message.message;
      if (!usage) return all;
      const read =
        usage.input_tokens + (usage.cache_creation_input_tokens ?? 0);
      const written = counts.get(id)?.written ?? 0;
      last = id;
      counts.set(id, { read, written: Math.max(written, usage.output_tokens) });
    } else if (
      message.type === 'stream_event' &&
      message.event.type === 'message_delta'
    ) {
      // Only this one knows how much was written in the end.
      const count = counts.get(last);
      const written = message.event.usage.output_tokens;
      if (count) count.written = Math.max(count.written, written);
    } else return all;
    all = 0;
    for (const { read, written } of counts.values()) all += read + written;
    return all;
  };
};
