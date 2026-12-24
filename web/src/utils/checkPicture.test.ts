import { describe, expect, it } from 'vitest';

import { checkPicture } from './checkPicture';

const file = { name: 'shot.png', type: 'image/png', size: 1000 };

describe('checkPicture', () => {
  it('takes a normal picture', () => {
    expect(checkPicture(file, 7)).toEqual({ type: 'image/png' });
  });
  it.each([
    ['another kind of file', { ...file, type: 'application/pdf' }, 0, 'PNG'],
    ['a picture over 5 MB', { ...file, size: 5_242_881 }, 0, '5 MB'],
    ['a ninth picture', file, 8, '8 pictures'],
  ])('refuses %s', (_, picture, already, reason) => {
    expect(checkPicture(picture, already)).toEqual({
      problem: expect.stringContaining(reason),
    });
  });
});
