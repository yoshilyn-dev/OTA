import { expect, it } from 'vitest';

import { splitCode } from './splitCode';

it('finds the words between backticks', () => {
  expect(splitCode('Run `npm test` in `web`.')).toEqual([
    { text: 'Run ', isCode: false },
    { text: 'npm test', isCode: true },
    { text: ' in ', isCode: false },
    { text: 'web', isCode: true },
    { text: '.', isCode: false },
  ]);
  expect(splitCode('One ` alone')).toEqual([
    { text: 'One ` alone', isCode: false },
  ]);
  expect(splitCode('')).toEqual([]);
});
