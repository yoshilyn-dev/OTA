import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { createUsage } from './createUsage';

const NONE = { five: null, week: null };
const SOON = '2026-12-25T19:00:00+00:00';
const LIMITS = {
  rate_limits: {
    five_hour: { utilization: 31, resets_at: SOON },
    seven_day: null,
  },
};

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'office-usage-'));
});
afterEach(() => rmSync(folder, { recursive: true }));

const line = (id: string, output_tokens: number) =>
  `${JSON.stringify({
    type: 'assistant',
    timestamp: new Date().toISOString(),
    cwd: 'Q:\\shop',
    message: {
      id,
      model: 'claude-opus-5-5',
      usage: { input_tokens: 1, output_tokens },
    },
  })}\n`;
const save = (path: string, text: string) => {
  const file = join(folder, path);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  return file;
};
const create = (askLimits: () => Promise<unknown> = async () => LIMITS) =>
  createUsage({ folder, askLimits });

it('counts an id once per chat file, and subagents too', async () => {
  save('shop/one.jsonl', line('a', 9) + line('a', 9) + line('b', 4));
  save('shop/one/subagents/agent-1.jsonl', line('c', 19));
  save('shop/one/notes.txt', line('d', 1000));
  const { days, limits } = await create()();
  expect(days.at(-1)?.projects).toEqual({ 'Q:\\shop': 35 });
  expect(limits).toEqual({
    five: { used: 31, until: Date.parse(SOON) },
    week: null,
  });
});

it('sees what was added to a chat since the last time', async () => {
  const file = save('shop/one.jsonl', line('a', 9));
  const read = create();
  expect((await read()).days.at(-1)?.tokens).toBe(10);
  appendFileSync(file, line('b', 4));
  expect((await read()).days.at(-1)?.tokens).toBe(15);
  rmSync(file);
  expect((await read()).days.at(-1)?.tokens).toBe(0);
});

it('does not open chats from before the 30 days', async () => {
  const file = save('shop/old.jsonl', line('a', 9));
  const longAgo = new Date(Date.now() - 40 * 86_400_000);
  utimesSync(file, longAgo, longAgo);
  expect((await create()()).models).toEqual([]);
});

it('still counts tokens when the limits fail', async () => {
  save('shop/one.jsonl', line('a', 9));
  const { days, limits } = await create(async () => {
    throw new Error('offline');
  })();
  expect(limits).toEqual(NONE);
  expect(days.at(-1)?.tokens).toBe(10);
});

it('shows 30 empty days when there are no chats yet', async () => {
  const read = createUsage({
    folder: join(folder, 'missing'),
    askLimits: async () => null,
  });
  const { days, limits } = await read();
  expect(days).toHaveLength(30);
  expect(limits).toEqual(NONE);
});
