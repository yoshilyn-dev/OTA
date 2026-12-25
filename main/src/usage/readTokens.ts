import { z } from 'zod';

const MARK = '"type":"assistant"';
const LINE_END = 10;

const lineSchema = z
  .object({
    type: z.literal('assistant'),
    timestamp: z.iso.datetime(),
    cwd: z.string().min(1),
    message: z.object({
      id: z.string(),
      model: z.string(),
      usage: z.object({
        input_tokens: z.number(),
        cache_creation_input_tokens: z.number().nullish(),
        output_tokens: z.number(),
      }),
    }),
  })
  .transform(({ timestamp, cwd, message: { id, model, usage } }) => ({
    id,
    model,
    cwd,
    time: Date.parse(timestamp),
    // The same as a ticket counts: not what Claude reads again from its cache.
    tokens:
      usage.input_tokens +
      (usage.cache_creation_input_tokens ?? 0) +
      usage.output_tokens,
  }));
export type Spent = z.infer<typeof lineSchema>;

const readLine = (line: string): Spent[] => {
  try {
    const { data } = lineSchema.safeParse(JSON.parse(line));
    return data ? [data] : [];
  } catch {
    return [];
  }
};

/** Chats can be 100 MB, so only the lines that can count are parsed. */
export const readTokens = (chat: Buffer): Spent[] => {
  const spent: Spent[] = [];
  let at = chat.indexOf(MARK);
  while (at >= 0) {
    const start = chat.lastIndexOf(LINE_END, at) + 1;
    const next = chat.indexOf(LINE_END, at);
    const end = next < 0 ? chat.length : next;
    spent.push(...readLine(chat.toString('utf8', start, end)));
    at = chat.indexOf(MARK, end);
  }
  return spent;
};
