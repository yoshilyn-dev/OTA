import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readElsewhere } from './readElsewhere';

const line = (uuid: string, entrypoint?: string, rest = {}) =>
  `${JSON.stringify({ type: 'user', uuid, entrypoint, ...rest })}\n`;

describe('readElsewhere', () => {
  let folder: string;
  let file: string;
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'office-'));
    file = join(folder, 'chat.jsonl');
  });
  afterEach(() => rm(folder, { recursive: true }));
  const read = async (text: string, from = 0) => {
    await writeFile(file, text);
    const { messages, last, end } = await readElsewhere(file, from);
    return { ids: messages.map(({ uuid }) => uuid), last, end };
  };

  it('finds what the terminal wrote, and not what the app wrote', async () => {
    const text = line('a', 'sdk-ts') + line('b', 'cli') + line('c', 'sdk-ts');
    expect(await read(text)).toEqual({
      ids: ['b'],
      last: 'b',
      end: text.length,
    });
  });
  it('goes on where it was, also after letters that take more bytes', async () => {
    const before = line('é', 'cli');
    const from = Buffer.byteLength(before);
    const text = before + line('b', 'cli');
    expect(await read(text, from)).toMatchObject({
      ids: ['b'],
      end: Buffer.byteLength(text),
    });
    expect(await read(text, Buffer.byteLength(text))).toMatchObject({
      ids: [],
      end: Buffer.byteLength(text),
    });
  });
  it('leaves a half written line for the next time', async () => {
    const whole = line('a', 'cli');
    const text = whole + line('b', 'cli').slice(0, 20);
    expect(await read(text)).toMatchObject({ ids: ['a'], end: whole.length });
  });
  it.each([
    ['helpers', line('a', 'cli', { isSidechain: true })],
    ['other lines', line('a', 'cli', { type: 'attachment' })],
    ['lines without a window', line('a')],
    ['broken lines', '{"type":\n'],
  ])('leaves out %s', async (_, text) => {
    expect((await read(text)).ids).toEqual([]);
  });
  it('knows which lines are hidden', async () => {
    await writeFile(file, line('a', 'cli', { isMeta: true }));
    const { messages } = await readElsewhere(file, 0);
    expect(messages).toMatchObject([{ is_meta: true }]);
  });
});
