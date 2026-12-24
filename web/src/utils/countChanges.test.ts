import { describe, expect, it } from 'vitest';

import { countChanges } from './countChanges';

describe('countChanges', () => {
  it('counts what is new and what is gone', () => {
    expect(countChanges('@@ -1,2 +1,3 @@\n one\n-two\n+2\n+3\n')).toEqual({
      added: 2,
      gone: 1,
    });
  });
  it('leaves out the lines for git', () => {
    const patch = '--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n@@ -9 +9 @@\n+c';
    expect(countChanges(patch)).toEqual({ added: 2, gone: 1 });
  });
  it('finds nothing where nothing is', () => {
    expect(countChanges('')).toEqual({ added: 0, gone: 0 });
    expect(countChanges('Binary files differ')).toEqual({ added: 0, gone: 0 });
  });
});
