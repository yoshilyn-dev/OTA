import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { readGit } from './readGit';

const root = mkdtempSync(join(tmpdir(), 'office-git-'));

describe('readGit', () => {
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('is empty for a folder without git', async () => {
    expect(await readGit(root)).toEqual({ branch: null, changed: null });
  });
  it('counts changed and new files', async () => {
    execFileSync('git', ['init', '-q', '-b', 'main', root]);
    writeFileSync(join(root, 'a.txt'), '');
    writeFileSync(join(root, 'b.txt'), '');
    expect(await readGit(root)).toEqual({ branch: 'main', changed: 2 });
  });
});
