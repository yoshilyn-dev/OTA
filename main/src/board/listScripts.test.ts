import { expect, it } from 'vitest';

import { listScripts } from './listScripts';

it('finds what is run, not what is only written to a file', () => {
  expect(listScripts('cd a && bash <<EOF\ngit push\nEOF\nls')).toEqual([
    { name: 'bash', text: 'git push' },
  ]);
  expect(listScripts("python3 - <<'PY'\nprint(1)\n\nPY")).toEqual([
    { name: 'python3', text: 'print(1)' },
  ]);
  expect(listScripts('cat > a.sh <<EOF\ngit push\nEOF')).toEqual([]);
  expect(listScripts('git commit -F - <<EOF\nfix: a\nEOF')).toEqual([]);
});
