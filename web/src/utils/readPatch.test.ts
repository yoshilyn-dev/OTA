import { describe, expect, it } from 'vitest';

import { readPatch } from './readPatch';

const PATCH = `diff --git a/src/a.ts b/src/a.ts
index 1..2 100644
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,3 +10,4 @@ const x = 1;
 one
-two
+--- three
+four
\\ No newline at end of file
`;

describe('readPatch', () => {
  it('tells lines that came from lines that left', () => {
    expect(readPatch(PATCH)).toEqual([
      { kind: 'place', text: 'Line 10' },
      { kind: 'same', text: 'one' },
      { kind: 'gone', text: 'two' },
      { kind: 'new', text: '--- three' },
      { kind: 'new', text: 'four' },
    ]);
  });
  it('reads bare lines too', () => {
    expect(readPatch('+a\r\n b')).toEqual([
      { kind: 'new', text: 'a' },
      { kind: 'same', text: 'b' },
    ]);
  });
  it('is empty for a file that is not text', () => {
    expect(readPatch('')).toEqual([]);
  });
  it('uses the old place for a file that is gone', () => {
    expect(readPatch('@@ -7,1 +0,0 @@\n-one')).toEqual([
      { kind: 'place', text: 'Line 7' },
      { kind: 'gone', text: 'one' },
    ]);
  });
});
