import { expect, it } from 'vitest';

import { splitComment } from './splitComment';

it('takes the comment off a value', () => {
  expect(splitComment('haiku  # cheap')).toEqual(['haiku', '  # cheap']);
  expect(splitComment('"a # b" # c')).toEqual(['"a # b"', ' # c']);
  expect(splitComment("'it' ")).toEqual(["'it'", '']);
  expect(splitComment('Knows C# well ')).toEqual(['Knows C# well', '']);
  expect(splitComment('# only this')).toEqual(['', '# only this']);
  expect(splitComment('')).toEqual(['', '']);
});
