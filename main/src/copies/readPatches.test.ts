import { describe, expect, it } from 'vitest';

import { readPatches } from './readPatches';

const DIFF = `diff --git a/src/a b.ts b/src/a b.ts
index 1..2 100644
--- a/src/a b.ts
+++ b/src/a b.ts
@@ -1 +1 @@
-old
+diff --git is only text here
diff --git a/new.ts b/new.ts
new file mode 100644
--- /dev/null
+++ b/new.ts
@@ -0,0 +1 @@
+deleted file mode
diff --git a/pic.png b/pic.png
deleted file mode 100644
Binary files a/pic.png and /dev/null differ
`;

describe('readPatches', () => {
  it('gives each file its own lines', () => {
    expect(readPatches(DIFF)).toEqual([
      {
        path: 'src/a b.ts',
        kind: 'changed',
        patch: '@@ -1 +1 @@\n-old\n+diff --git is only text here',
      },
      {
        path: 'new.ts',
        kind: 'new',
        patch: '@@ -0,0 +1 @@\n+deleted file mode',
      },
      { path: 'pic.png', kind: 'gone', patch: '' },
    ]);
  });
  it('gives nothing without changes', () => {
    expect(readPatches('')).toEqual([]);
  });
});
