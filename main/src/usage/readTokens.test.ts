import { expect, it } from 'vitest';

import { readTokens } from './readTokens';

const TIME = '2026-12-24T07:00:00.123Z';
const usage = {
  input_tokens: 10,
  cache_creation_input_tokens: 500,
  cache_read_input_tokens: 90_000,
  output_tokens: 40,
};
const line = (message: object, rest: object = {}) =>
  JSON.stringify({
    type: 'assistant',
    timestamp: TIME,
    cwd: 'D:\\shop',
    message: { id: 'a', model: 'claude-opus-5-5', usage, ...message },
    ...rest,
  });
const read = (...lines: string[]) => readTokens(Buffer.from(lines.join('\n')));

it('counts what is new, and leaves out what was read again', () => {
  expect(read(line({}))).toEqual([
    {
      id: 'a',
      model: 'claude-opus-5-5',
      cwd: 'D:\\shop',
      time: Date.parse(TIME),
      tokens: 550,
    },
  ]);
});

it('finds every answer between the other lines', () => {
  const said = JSON.stringify({ type: 'user', message: { content: 'Héllo' } });
  const found = read(said, line({}), said, line({ id: 'b' }), '');
  expect(found.map(({ id }) => id)).toEqual(['a', 'b']);
});

it('skips lines it cannot read', () => {
  const half = line({ id: 'c' }).slice(0, -20);
  const inside = line({}, { type: 'user', of: { type: 'assistant' } });
  const lines = [half, line({ usage: null }), line({}, { cwd: '' }), inside];
  expect(read(...lines, line({ id: 'd' })).map(({ id }) => id)).toEqual(['d']);
  expect(read('')).toEqual([]);
});
