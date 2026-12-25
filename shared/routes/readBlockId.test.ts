import { expect, it } from 'vitest';

import { nameBlock } from './nameBlock';
import { readBlockId } from './readBlockId';
import { toBlockId } from './toBlockId';

it('reads back who stands where', () => {
  const block = { step: 'doing', agent: 'ann-lee' };
  expect(readBlockId(toBlockId(block))).toEqual(block);
  expect(nameBlock('doing/ann-lee')).toBe('Ann lee');
  expect(nameBlock('start')).toBe('New tickets');
});
