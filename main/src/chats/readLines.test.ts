import { expect, it } from 'vitest';

import { readLines } from './readLines';

it('reads whole lines, and skips broken ones', () => {
  const text = '{"type":"user"}\n\n{"type":\n{"type":"system"}\n';
  expect(readLines(text)).toEqual([{ type: 'user' }, { type: 'system' }]);
});
