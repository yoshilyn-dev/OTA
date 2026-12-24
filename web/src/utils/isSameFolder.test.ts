import { expect, it } from 'vitest';

import { isSameFolder } from './isSameFolder';

it('does not care about capitals', () => {
  expect(isSameFolder('D:\\Shop', 'd:\\shop')).toBe(true);
  expect(isSameFolder('D:\\Shop', 'D:\\Shop\\web')).toBe(false);
  expect(isSameFolder('D:\\Shop', undefined)).toBe(false);
});
