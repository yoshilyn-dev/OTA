import { describe, expect, it } from 'vitest';

import { chooseRepo } from './chooseRepo';

const blog = { folder: 'blog', changed: 0 };
const shop = { folder: 'shop', changed: 2 };
const own = { folder: '', changed: 0 };

describe('chooseRepo', () => {
  it('goes back to the one you had open, while it is there', () => {
    expect(chooseRepo([own, blog, shop], 'blog')).toBe('blog');
    expect(chooseRepo([blog, shop], 'gone')).toBe('shop');
  });
  it('starts with the project itself, or with one that has changes', () => {
    expect(chooseRepo([blog, shop, own], undefined)).toBe('');
    expect(chooseRepo([blog, shop], undefined)).toBe('shop');
    expect(chooseRepo([blog], undefined)).toBe('blog');
  });
  it('is the project itself when there is nothing to choose', () => {
    expect(chooseRepo([], 'shop')).toBe('');
  });
});
