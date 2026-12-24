import { describe, expect, it } from 'vitest';

import { isInside } from './isInside';

describe('isInside', () => {
  it.each([
    ['the folder itself, in other letters', 'd:/Work', true],
    ['a file deep inside it', 'D:\\work\\shop\\src\\a.ts', true],
    ['the folder around it', 'D:\\', false],
    ['a folder that only starts the same', 'D:\\work-old', false],
    ['a way out of it', 'D:\\work\\..\\other', false],
  ])('%s', (_, path, expected) => {
    expect(isInside(path, 'D:\\work')).toBe(expected);
  });
  it('knows a whole drive', () => {
    expect(isInside('D:\\work', 'd:\\')).toBe(true);
  });
});
