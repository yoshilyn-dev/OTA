import { expect, it } from 'vitest';

import { putBack } from './putBack';

const say = (text: string, ...ids: string[]) => ({
  text,
  pictures: ids.map((id) => ({
    id,
    name: id,
    type: 'image/png' as const,
    data: '',
  })),
});
const nothing = say('');

it('keeps both the unsent words and the new ones', () => {
  const first = say('First', 'a');
  expect(putBack(first, { ...nothing, unsent: nothing })).toMatchObject(first);
  expect(
    putBack(first, { ...say('Second', 'b'), unsent: nothing })
  ).toMatchObject(say('First\n\nSecond', 'a', 'b'));
});

it('keeps the order of messages that come back together', () => {
  const now = { ...say('Third', 'c'), unsent: nothing };
  const both = putBack(say('Second', 'b'), putBack(say('First', 'a'), now));
  expect(both).toMatchObject(say('First\n\nSecond\n\nThird', 'a', 'b', 'c'));
});

it('loses nothing when you changed what came back', () => {
  const back = putBack(say('First'), { ...nothing, unsent: nothing });
  const both = putBack(say('Second'), { ...back, text: 'Changed' });
  expect(both.text).toBe('Second\n\nChanged');
});
