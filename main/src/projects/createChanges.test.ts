import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { runGit } from '../runGit';

import { createChanges } from './createChanges';

const changes = createChanges();
const roots: string[] = [];

const write = (file: string, text: string | Buffer) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
const makeRoot = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'office-changes-')));
  roots.push(root);
  return root;
};
const makeRepo = async () => {
  const root = makeRoot();
  const shop = join(root, 'shop');
  mkdirSync(shop);
  await runGit(shop, 'init', '--quiet', '-b', 'main');
  await runGit(shop, 'config', 'user.name', 'Test');
  await runGit(shop, 'config', 'user.email', 'test@example.com');
  await runGit(shop, 'config', 'core.autocrlf', 'false');
  await runGit(shop, 'config', 'commit.gpgsign', 'false');
  return { root, shop };
};
const start = async () => {
  const { root, shop } = await makeRepo();
  for (const name of ['a.txt', 'b.txt', 'c.txt', 'web/d.txt']) {
    write(join(shop, name), `${name}\n`);
  }
  await runGit(shop, 'add', '.');
  await runGit(shop, 'commit', '--quiet', '-m', 'chore: start');
  return { root, shop };
};
const addRemote = async (root: string, shop: string, name = 'origin') => {
  const remote = join(root, `${name}.git`);
  await runGit(root, 'init', '--quiet', '--bare', '-b', 'main', remote);
  await runGit(shop, 'remote', 'add', name, remote);
  return remote;
};
const readIndex = (shop: string) => readFileSync(join(shop, '.git/index'));
const listStaged = (shop: string) => runGit(shop, 'ls-files', '--stage');
const listCommitted = async (shop: string) => {
  const show = ['show', '--name-only', '--no-renames', '--format=', 'HEAD'];
  return (await runGit(shop, ...show)).split('\n').sort();
};
const readStatus = async (shop: string) =>
  (await runGit(shop, 'status', '--porcelain', '--untracked-files=all')).split(
    '\n'
  );
const pathsOf = async (project: string) =>
  (await changes.list(project)).files.map(({ path }) => path).sort();

describe.concurrent('createChanges', { timeout: 60_000 }, () => {
  afterAll(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
  });

  it('lists changed, new and gone files, and leaves the index alone', async () => {
    const { shop } = await start();
    write(join(shop, 'a.txt'), 'other\n');
    rmSync(join(shop, 'b.txt'));
    write(join(shop, 'web/né w.txt'), 'one\ntwo');
    write(join(shop, 'pic.png'), Buffer.from([137, 0, 1]));
    write(join(shop, 'staged.txt'), 'staged\n');
    await runGit(shop, 'add', '--', 'staged.txt');
    // The same text with another time makes git want to write the index.
    utimesSync(join(shop, 'c.txt'), new Date(), new Date(Date.now() + 9000));
    const before = readIndex(shop);
    const { files, ...rest } = await changes.list(shop);
    expect(rest).toEqual({ branch: 'main', hasRemote: false, isRepo: true });
    expect(files).toEqual([
      {
        path: 'a.txt',
        kind: 'changed',
        patch: '@@ -1 +1 @@\n-a.txt\n+other',
      },
      { path: 'b.txt', kind: 'gone', patch: '@@ -1 +0,0 @@\n-b.txt' },
      { path: 'staged.txt', kind: 'new', patch: '@@ -0,0 +1 @@\n+staged' },
      { path: 'pic.png', kind: 'new', patch: '' },
      {
        path: 'web/né w.txt',
        kind: 'new',
        patch: '@@ -0,0 +1,2 @@\n+one\n+two',
      },
    ]);
    expect(readIndex(shop).equals(before)).toBe(true);
  });

  it('caps a very long new file', async () => {
    const { shop } = await start();
    write(join(shop, 'long.txt'), 'word\n'.repeat(100_000));
    const { files } = await changes.list(shop);
    expect(files[0]?.patch).toHaveLength(200_000);
  });

  it('lists and commits only what is inside a project in a subfolder', async () => {
    const { shop } = await start();
    const web = join(shop, 'web');
    write(join(shop, 'a.txt'), 'other\n');
    write(join(shop, 'new.txt'), 'new\n');
    write(join(web, 'd.txt'), 'other\n');
    write(join(web, '[id].txt'), 'new\n');
    write(join(web, 'i.txt'), 'not ticked\n');
    expect(await pathsOf(web)).toEqual(['[id].txt', 'd.txt', 'i.txt']);
    const paths = ['d.txt', '[id].txt'];
    await changes.commit({ project: web, paths, message: 'fix: web' });
    expect(await listCommitted(shop)).toEqual(['web/[id].txt', 'web/d.txt']);
    expect(await pathsOf(web)).toEqual(['i.txt']);
  });

  it('works before the first commit', async () => {
    const { shop } = await makeRepo();
    write(join(shop, 'a.txt'), 'a\n');
    write(join(shop, 'b.txt'), 'b\n');
    await runGit(shop, 'add', '--', 'a.txt');
    expect(await pathsOf(shop)).toEqual(['a.txt', 'b.txt']);
    write(join(shop, '.git/hooks/pre-commit'), '#!/bin/sh\nexit 1\n');
    const work = { project: shop, paths: ['b.txt'], message: 'feat: b' };
    await expect(changes.commit(work)).rejects.toThrow();
    expect(await readStatus(shop)).toEqual(['A  a.txt', '?? b.txt']);
    rmSync(join(shop, '.git/hooks/pre-commit'));
    await changes.commit(work);
    expect(await listCommitted(shop)).toEqual(['b.txt']);
    expect(await readStatus(shop)).toEqual(['A  a.txt']);
  });

  it('commits only the ticked files', async () => {
    const { shop } = await start();
    write(join(shop, 'a.txt'), 'ticked\n');
    write(join(shop, 'new.txt'), 'ticked too\n');
    write(join(shop, 'b.txt'), 'staged\n');
    await runGit(shop, 'add', '--', 'b.txt');
    write(join(shop, 'b.txt'), 'and changed again\n');
    write(join(shop, 'c.txt'), 'not staged\n');
    const staged = await runGit(shop, 'ls-files', '--stage', 'b.txt', 'c.txt');
    const { commit } = await changes.commit({
      project: shop,
      paths: ['a.txt', 'new.txt'],
      message: '#1 fix: two\n\nfiles',
    });
    expect(commit).toBe(await runGit(shop, 'rev-parse', 'HEAD'));
    expect(await runGit(shop, 'rev-list', '--count', 'HEAD')).toBe('2');
    expect(await runGit(shop, 'log', '-1', '--format=%B')).toBe(
      '#1 fix: two\n\nfiles'
    );
    expect(await listCommitted(shop)).toEqual(['a.txt', 'new.txt']);
    expect(await readStatus(shop)).toEqual(['MM b.txt', ' M c.txt']);
    expect(await runGit(shop, 'ls-files', '--stage', 'b.txt', 'c.txt')).toBe(
      staged
    );
    expect(readFileSync(join(shop, 'b.txt'), 'utf8')).toBe(
      'and changed again\n'
    );
  });

  it('commits a file that is gone', async () => {
    const { shop } = await start();
    rmSync(join(shop, 'a.txt'));
    await runGit(shop, 'rm', '--quiet', '--', 'b.txt');
    const paths = ['a.txt', 'b.txt'];
    await changes.commit({ project: shop, paths, message: 'chore: less' });
    expect(await listCommitted(shop)).toEqual(paths);
    expect(await pathsOf(shop)).toEqual([]);
  });

  it('gives the error of a hook and puts the index back', async () => {
    const { shop } = await start();
    write(
      join(shop, '.git/hooks/pre-commit'),
      '#!/bin/sh\necho "lint says no" >&2\nexit 1\n'
    );
    write(join(shop, 'a.txt'), 'ticked\n');
    write(join(shop, 'new.txt'), 'ticked too\n');
    write(join(shop, 'b.txt'), 'staged\n');
    await runGit(shop, 'add', '--', 'b.txt');
    const [staged, status] = [await listStaged(shop), await readStatus(shop)];
    const head = await runGit(shop, 'rev-parse', 'HEAD');
    const paths = ['a.txt', 'new.txt'];
    await expect(
      changes.commit({ project: shop, paths, message: 'fix: two' })
    ).rejects.toThrow('lint says no');
    expect(await listStaged(shop)).toBe(staged);
    expect(await readStatus(shop)).toEqual(status);
    expect(await runGit(shop, 'rev-parse', 'HEAD')).toBe(head);
  });

  it('refuses paths that are not one changed file of the project', async () => {
    const { root, shop } = await start();
    write(join(root, 'secret.txt'), 'secret');
    write(join(shop, 'a.txt'), 'other\n');
    write(join(shop, 'web/d.txt'), 'other\n');
    write(join(shop, '$id.txt'), 'new\n');
    const staged = await listStaged(shop);
    const refuse = async (path: string, reason: string) =>
      expect(
        changes.commit({ project: shop, paths: ['a.txt', path], message: 'x' })
      ).rejects.toThrow(reason);
    const outside = 'is not a file in this project';
    await refuse('../secret.txt', outside);
    await refuse('web/../../secret.txt', outside);
    await refuse(join(root, 'secret.txt'), outside);
    await refuse(join(shop, 'a.txt'), outside);
    await refuse('.', outside);
    await refuse('web/..', outside);
    await refuse('web', 'has no changes any more');
    await refuse('b.txt', 'has no changes any more');
    await refuse('$id.txt', 'can’t be committed here');
    expect(await listStaged(shop)).toBe(staged);
    expect(await runGit(shop, 'rev-list', '--count', 'HEAD')).toBe('1');
  });

  it('refuses a file that only left git', async () => {
    const { shop } = await start();
    await runGit(shop, 'rm', '--quiet', '--cached', '--', 'a.txt');
    write(join(shop, 'b.txt'), 'other\n');
    const { files } = await changes.list(shop);
    expect(files.map(({ path, kind }) => `${kind} ${path}`)).toEqual([
      'gone a.txt',
      'changed b.txt',
    ]);
    const paths = ['a.txt', 'b.txt'];
    await expect(
      changes.commit({ project: shop, paths, message: 'x' })
    ).rejects.toThrow('still in the folder');
    expect(await readStatus(shop)).toEqual([
      'D  a.txt',
      ' M b.txt',
      '?? a.txt',
    ]);
  });

  it('lists the files of a merge that clashed', async () => {
    const { shop } = await start();
    await runGit(shop, 'checkout', '--quiet', '-b', 'other');
    write(join(shop, 'b.txt'), 'theirs\n');
    await runGit(shop, 'commit', '--quiet', '-am', 'fix: theirs');
    await runGit(shop, 'checkout', '--quiet', 'main');
    write(join(shop, 'b.txt'), 'yours\n');
    await runGit(shop, 'commit', '--quiet', '-am', 'fix: yours');
    await runGit(shop, 'merge', 'other').catch(() => '');
    write(join(shop, 'a.txt'), 'other\n');
    const { files } = await changes.list(shop);
    expect(files.map(({ path }) => path)).toEqual(['a.txt', 'b.txt']);
    expect(files[0]?.patch).toBe('@@ -1 +1 @@\n-a.txt\n+other');
    expect(files[1]?.patch).toContain('+<<<<<<< HEAD');
    const work = { project: shop, paths: ['a.txt'], message: 'x' };
    await expect(changes.commit(work)).rejects.toThrow('during a merge');
  });

  it('knows a folder without git, and one inside another repo', async () => {
    const none = { files: [], branch: null, hasRemote: false, isRepo: false };
    expect(await changes.list(makeRoot())).toEqual(none);
    const { shop } = await start();
    await runGit(shop, 'init', '--quiet', join(shop, 'inner'));
    write(join(shop, 'inner/x.txt'), 'x');
    expect(await pathsOf(shop)).toEqual([]);
  });

  it('pushes the current branch, and only that one', async () => {
    const { root, shop } = await start();
    const remote = await addRemote(root, shop);
    expect(await changes.list(shop)).toMatchObject({ hasRemote: true });
    expect(await changes.push(shop)).toEqual({ branch: 'main' });
    await runGit(shop, 'branch', 'mine');
    await runGit(shop, 'checkout', '--quiet', '-b', 'fix/one');
    await runGit(shop, 'tag', 'fix/one');
    write(join(shop, 'a.txt'), 'other\n');
    const work = { project: shop, paths: ['a.txt'], message: 'fix: a' };
    const { commit } = await changes.commit(work);
    expect(await changes.push(shop)).toEqual({ branch: 'fix/one' });
    const refs = ['for-each-ref', '--format=%(refname)'];
    expect((await runGit(remote, ...refs)).split('\n')).toEqual([
      'refs/heads/fix/one',
      'refs/heads/main',
    ]);
    expect(await runGit(remote, 'rev-parse', 'fix/one')).toBe(commit);
    const goal = ['config', '--get', 'branch.fix/one.merge'];
    expect(await runGit(shop, ...goal)).toBe('refs/heads/fix/one');
  });

  it('follows the remote and the branch that git has saved', async () => {
    const { root, shop } = await start();
    await addRemote(root, shop);
    const other = await addRemote(root, shop, 'other');
    await runGit(shop, 'config', 'branch.main.remote', 'other');
    await runGit(shop, 'config', 'branch.main.merge', 'refs/heads/next');
    await changes.push(shop);
    const refs = ['for-each-ref', '--format=%(refname)'];
    expect(await runGit(other, ...refs)).toBe('refs/heads/next');
  });

  it('never moves a branch in the project itself', async () => {
    const { root, shop } = await start();
    const remote = await addRemote(root, shop);
    const main = await runGit(shop, 'rev-parse', 'main');
    await runGit(shop, 'checkout', '--quiet', '--track', '-b', 'own', 'main');
    write(join(shop, 'a.txt'), 'other\n');
    const work = { project: shop, paths: ['a.txt'], message: 'fix: a' };
    await changes.commit(work);
    await changes.push(shop);
    expect(await runGit(shop, 'rev-parse', 'main')).toBe(main);
    const refs = ['for-each-ref', '--format=%(refname)'];
    expect(await runGit(remote, ...refs)).toBe('refs/heads/own');
  });

  it('does not push over newer work', async () => {
    const { root, shop } = await start();
    const remote = await addRemote(root, shop);
    await changes.push(shop);
    const newest = await runGit(remote, 'rev-parse', 'main');
    const other = ['commit', '--quiet', '--amend', '-m', 'chore: other'];
    await runGit(shop, ...other);
    await expect(changes.push(shop)).rejects.toThrow('rejected');
    expect(await runGit(remote, 'rev-parse', 'main')).toBe(newest);
  });

  it('says why it can’t push', async () => {
    const { root, shop } = await start();
    await expect(changes.push(shop)).rejects.toThrow('has no remote');
    await addRemote(root, shop, 'one');
    await addRemote(root, shop, 'two');
    await expect(changes.push(shop)).rejects.toThrow('more than one remote');
    await runGit(shop, 'checkout', '--quiet', '--detach');
    expect(await changes.list(shop)).toMatchObject({ branch: null });
    await expect(changes.push(shop)).rejects.toThrow('not on a branch');
  });
});
