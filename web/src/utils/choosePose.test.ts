import { describe, expect, it } from 'vitest';

import { choosePose } from './choosePose';

const waiting = { busy: true, asking: true };
const working = { busy: true, asking: false };
const done = { busy: false, asking: false };

describe('choosePose', () => {
  it('puts a question for you first, then work', () => {
    expect(choosePose([done, working, waiting])).toBe('ask');
    expect(choosePose([done, working])).toBe('work');
    expect(choosePose([done])).toBe('idle');
  });
});
