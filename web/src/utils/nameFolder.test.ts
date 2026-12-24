import { describe, expect, it } from 'vitest';

import { nameFolder } from './nameFolder';

describe('nameFolder', () => {
  it.each([
    ['D:\\personal\\office', 'office'],
    ['D:\\personal\\office\\', 'office'],
    ['/home/me/app', 'app'],
    ['D:\\', 'D:'],
    ['/', '/'],
  ])('names %s %s', (path, name) => {
    expect(nameFolder(path)).toBe(name);
  });
});
