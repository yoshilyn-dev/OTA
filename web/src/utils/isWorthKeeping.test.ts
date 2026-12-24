import { expect, it } from 'vitest';

import { isWorthKeeping } from './isWorthKeeping';
import { EMPTY_DRAFT } from './readDrafts';

const how = { model: 'opus', effort: 'high' as const };

it('keeps words, and a choice only for a chat that exists', () => {
  expect(isWorthKeeping('new D:\\shop', { ...EMPTY_DRAFT, how })).toBe(false);
  expect(isWorthKeeping('some-chat', { ...EMPTY_DRAFT, how })).toBe(true);
  expect(
    isWorthKeeping('new D:\\shop', { ...EMPTY_DRAFT, how, text: 'Hi' })
  ).toBe(true);
  expect(isWorthKeeping('some-chat', EMPTY_DRAFT)).toBe(false);
});
