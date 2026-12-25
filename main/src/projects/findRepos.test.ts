import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runGit } from '../runGit';

import { createChanges } from './createChanges';
import { findRepos } from './findRepos';

const root = mkdtempSync(join(tmpdir(), 'office-repos-'));
const makeRepo = async (folder: string) => {
  const path = join(root, folder);
  mkdirSync(path, { recursive: true });
  await runGit(path, 'init', '--quiet', '-b', 'main');
  await runGit(path, 'config', 'user.name', 'Test');
  await runGit(path, 'config', 'user.email', 'test@example.com');
  await runGit(path, 'config', 'commit.gpgsign', 'false');
  writeFileSync(join(path, 'a.txt'), 'a\n');
};

describe('findRepos', () => {
  beforeAll(async () => {
    await makeRepo('all/shop');
    await makeRepo('all/more/blog');
    mkdirSync(join(root, 'all/plain'));
    // What is left of a repository that was taken apart.
    mkdirSync(join(root, 'all/.git/info'), { recursive: true });
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('finds the repositories inside a folder that is none itself', async () => {
    const found = await findRepos(join(root, 'all'));
    expect(found).toHaveLength(2);
    expect(found).toEqual(
      expect.arrayContaining([
        { folder: 'shop', changed: 1 },
        { folder: 'more/blog', changed: 1 },
      ])
    );
  });
  it('names a repository itself', async () => {
    expect(await findRepos(join(root, 'all/shop'))).toEqual([
      { folder: '', changed: 1 },
    ]);
  });
  it('gives folders that can be committed in, without the others', async () => {
    const project = `${join(root, 'all')}/shop`;
    const work = { project, paths: ['a.txt'], message: 'feat: a' };
    await createChanges().commit(work);
    const found = await findRepos(join(root, 'all'));
    expect(found).toContainEqual({ folder: 'shop', changed: 0 });
    expect(found).toContainEqual({ folder: 'more/blog', changed: 1 });
  });
});
