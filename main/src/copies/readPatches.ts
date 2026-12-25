import type { FileChangeSchema } from '~shared/board';

export const LONGEST = 200_000;

export const readPatches = (diff: string): FileChangeSchema[] =>
  diff.split(/^(?=diff --git )/m).flatMap((part) => {
    const path = part.match(/^diff --git a\/(.+) b\/\1$/m)?.[1];
    if (!path) return [];
    const start = part.search(/^@@ /m);
    const head = start < 0 ? part : part.slice(0, start);
    const isNew = /^new file mode/m.test(head);
    const isGone = /^deleted file mode/m.test(head);
    const patch = start < 0 ? '' : part.slice(start).trimEnd();
    const kind = isNew ? 'new' : isGone ? 'gone' : 'changed';
    return [{ path, kind, patch: patch.slice(0, LONGEST) }];
  });
