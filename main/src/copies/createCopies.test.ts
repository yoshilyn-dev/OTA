import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { runGit } from '../runGit';

import { createCopies } from './createCopies';

const copies = createCopies();
const roots: string[] = [];

const write = (file: string, text: string) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
const read = (...path: string[]) => readFileSync(join(...path), 'utf8').trim();

const start = async () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'office-copies-')));
  roots.push(root);
  const shop = join(root, 'shop');
  mkdirSync(shop);
  await runGit(shop, 'init', '--quiet', '-b', 'main');
  await runGit(shop, 'config', 'user.name', 'Test');
  await runGit(shop, 'config', 'user.email', 'test@example.com');
  await runGit(shop, 'config', 'core.autocrlf', 'false');
  write(join(shop, '.gitignore'), 'node_modules/\n.env\n*.log\n');
  write(join(shop, 'web/a.ts'), 'one\ntwo\nthree\n');
  write(join(shop, 'web/node_modules/dep/index.js'), 'keep me');
  write(join(shop, 'web/.env'), 'KEY=1');
  await runGit(shop, 'add', '.');
  await runGit(shop, 'commit', '--quiet', '-m', 'chore: start');
  return { root, shop };
};
const commit = async (shop: string, text: string) => {
  write(join(shop, 'web/a.ts'), text);
  await runGit(shop, 'commit', '--quiet', '-am', 'fix: yours');
};

describe.concurrent('createCopies', { timeout: 60_000 }, () => {
  afterAll(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
  });

  it('makes a copy that has the packages and the files you chose', async () => {
    const { shop } = await start();
    const web = join(shop, 'web');
    expect(await copies.listLeftOut(web)).toEqual(['.env']);
    const { folder, copy } = await copies.open(web, 7, ['.env', 'gone']);
    expect(folder).toBe(join(copy, 'web'));
    expect(read(folder, 'a.ts')).toContain('one');
    expect(read(folder, 'node_modules/dep/index.js')).toBe('keep me');
    expect(read(folder, '.env')).toBe('KEY=1');
    expect(await runGit(shop, 'status', '--porcelain')).toBe('');
    expect(await copies.reserve(shop, 1)).toBe(8);
    expect(await copies.reserve(web, 20)).toBe(20);
    write(join(folder, 'b.ts'), 'new');
    expect(await copies.open(web, 7, [])).toMatchObject({ folder });
    expect(await copies.listChanges(web, 7)).toEqual([
      { path: 'web/b.ts', kind: 'new', patch: expect.stringContaining('+new') },
    ]);
  });

  it('throws a copy away without touching your packages', async () => {
    const { root, shop } = await start();
    const { folder, copy } = await copies.open(shop, 1, []);
    write(join(root, 'other/file.txt'), 'keep me too');
    symlinkSync(join(root, 'other'), join(folder, 'linked'), 'junction');
    await copies.remove(shop, 1);
    expect(existsSync(copy)).toBe(false);
    expect(read(shop, 'web/node_modules/dep/index.js')).toBe('keep me');
    expect(read(root, 'other/file.txt')).toBe('keep me too');
    expect(await runGit(shop, 'worktree', 'list')).not.toContain('office-1');
    expect(await copies.reserve(shop, 1)).toBe(1);
    await copies.remove(shop, 1);
    expect(await runGit(shop, 'branch', '--list', 'office/*')).toBe('');
  });

  it('never takes your own folder for the copy', async () => {
    const { shop } = await start();
    const { copy } = await copies.open(shop, 1, []);
    rmSync(join(copy, '.git'));
    write(join(shop, 'private.txt'), 'mine');
    write(join(shop, 'web/a.ts'), 'mine');
    expect(await copies.listChanges(shop, 1)).toEqual([]);
    await expect(copies.merge(shop, 1, 'feat: a')).rejects.toThrow('is gone');
    const status = await runGit(shop, 'status', '--porcelain');
    expect(status.split('\n').sort()).toEqual([
      ' M web/a.ts',
      '?? private.txt',
    ]);
    expect(await runGit(shop, 'log', '--format=%s')).toBe('chore: start');
    mkdirSync(join(copy, '.git'));
    expect(await copies.listChanges(shop, 1)).toEqual([]);
    const again = await copies.open(shop, 1, []);
    expect(read(again.copy, 'web/a.ts')).toBe('one\ntwo\nthree');
  });

  it('loses nothing when a program still uses the copy', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    write(join(folder, 'web/b.ts'), 'work');
    const program = spawn(
      process.execPath,
      ['-e', 'setInterval(() => {}, 9)'],
      {
        cwd: join(folder, 'web'),
      }
    );
    await once(program, 'spawn');
    await expect(copies.remove(shop, 1)).rejects.toThrow('still uses');
    expect(read(folder, 'web/b.ts')).toBe('work');
    expect((await copies.listChanges(shop, 1)).length).toBe(1);
    program.kill();
    await once(program, 'exit');
    await copies.remove(shop, 1);
    expect(readdirSync(join(shop, '.claude/worktrees'))).toEqual([]);
  });

  it('finishes a copy that was cut off', async () => {
    const { shop } = await start();
    const { copy } = await copies.open(shop, 1, []);
    const git = await runGit(copy, 'rev-parse', '--absolute-git-dir');
    rmSync(join(git, 'office.json'));
    rmSync(join(copy, 'web'), { recursive: true });
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    expect(read(folder, 'web/.env')).toBe('KEY=1');
    expect(read(shop, 'web/node_modules/dep/index.js')).toBe('keep me');
  });

  it('gives requests at the same moment their numbers in order', async () => {
    const { shop } = await start();
    const all = [1, 2, 3, 4, 5, 6].map(() => copies.reserve(shop, 1));
    expect(await Promise.all(all)).toEqual([1, 2, 3, 4, 5, 6]);
    const [one, two] = await Promise.all([
      copies.open(shop, 1, []),
      copies.open(shop, 1, []),
    ]);
    expect(one).toEqual(two);
    expect(read(one.folder, 'web/node_modules/dep/index.js')).toBe('keep me');
  });

  it('starts from what you have when the work starts', async () => {
    const { shop } = await start();
    await copies.reserve(shop, 1);
    write(join(shop, 'web/late.ts'), 'late');
    await runGit(shop, 'add', '.');
    await runGit(shop, 'commit', '-qm', 'feat: late');
    const { folder, copy } = await copies.open(shop, 1, []);
    expect(read(folder, 'web/late.ts')).toBe('late');
    write(join(folder, 'web/b.ts'), 'new');
    await runGit(copy, 'add', '.');
    await runGit(copy, 'commit', '-qm', 'feat: b');
    rmSync(copy, { recursive: true });
    await copies.open(shop, 1, []);
    expect(read(folder, 'web/b.ts')).toBe('new');
  });

  it('merges as one commit and leaves your other changes alone', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    write(join(folder, 'web/b.ts'), 'new');
    write(join(shop, 'notes.txt'), 'mine');
    expect(existsSync(join(shop, 'web/b.ts'))).toBe(false);
    const { conflicts } = await copies.merge(shop, 1, 'feat: add b');
    expect(conflicts).toEqual([]);
    expect(read(shop, 'web/b.ts')).toBe('new');
    expect(read(shop, 'notes.txt')).toBe('mine');
    const log = await runGit(shop, 'log', '--format=%s');
    expect(log).toBe('feat: add b\nchore: start');
    const files = await runGit(shop, 'show', '--name-only', '--format=');
    expect(files).toBe('web/b.ts');
  });

  it('also merges when your folder moved on', async () => {
    const { shop } = await start();
    await runGit(shop, 'config', 'merge.ff', 'only');
    const { folder } = await copies.open(shop, 1, []);
    write(join(folder, 'web/b.ts'), 'new');
    await commit(shop, 'one\ntwo\nfour\n');
    expect(await copies.merge(shop, 1, 'feat: b')).toEqual({ conflicts: [] });
    expect(read(shop, 'web/b.ts')).toBe('new');
    expect(read(shop, 'web/a.ts')).toContain('four');
    expect(await runGit(shop, 'log', '--format=%s')).toBe(
      'feat: b\nfix: yours\nchore: start'
    );
    expect(await runGit(shop, 'log', '-1', '--format=%P')).not.toContain(' ');
  });

  it('leaves out what your folder ignores by now', async () => {
    const { shop } = await start();
    write(join(shop, '.gitignore'), '');
    await runGit(shop, 'commit', '--quiet', '-am', 'chore: ignore nothing');
    write(join(shop, '.gitignore'), 'node_modules/\n.env\n*.log\n');
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    write(join(folder, 'web/b.ts'), 'new');
    write(join(folder, 'api/.env'), 'KEY=2');
    write(join(folder, 'api/node_modules/dep/index.js'), 'dep');
    write(join(folder, 'api/ä b.ts'), 'new');
    const paths = ['api/ä b.ts', 'web/b.ts'];
    const changes = await copies.listChanges(shop, 1);
    expect(changes.map(({ path }) => path)).toEqual(paths);
    await copies.merge(shop, 1, 'feat: b');
    const show = ['-c', 'core.quotePath=false', 'show', '--name-only'];
    const files = await runGit(shop, ...show, '--format=');
    expect(files.split('\n')).toEqual(paths);
  });

  it('leaves those out too when an agent added everything', async () => {
    const { shop } = await start();
    write(join(shop, '.gitignore'), '');
    await runGit(shop, 'commit', '--quiet', '-am', 'chore: ignore nothing');
    write(join(shop, '.gitignore'), 'node_modules/\n.env\n*.log\n');
    for (const [name, ...add] of [
      ['all', '-A'],
      ['new', '-N', '.'],
    ]) {
      const request = await copies.reserve(shop, 1);
      const { folder } = await copies.open(shop, request, ['web/.env']);
      const file = `web/${name}.ts`;
      write(join(folder, file), 'new');
      write(join(folder, 'api/.env'), 'KEY=2');
      await runGit(folder, 'add', ...add);
      const changes = await copies.listChanges(shop, request);
      expect(changes.map(({ path }) => path)).toEqual([file]);
      await runGit(folder, 'add', ...add);
      await copies.merge(shop, request, 'feat: b');
      const files = await runGit(shop, 'show', '--name-only', '--format=');
      expect(files).toBe(file);
      expect(read(folder, 'web/.env')).toBe('KEY=1');
      await copies.remove(shop, request);
    }
    expect(read(shop, 'web/node_modules/dep/index.js')).toBe('keep me');
  });

  it('takes what an agent no longer wants to be ignored', async () => {
    const { shop } = await start();
    write(join(shop, '.gitignore'), 'node_modules/\n.env*\ndocs/\n');
    await runGit(shop, 'commit', '--quiet', '-am', 'chore: ignore docs');
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    write(join(folder, '.gitignore'), 'node_modules/\n.env*\n!.env.example\n');
    write(join(folder, '.env.example'), 'KEY=');
    write(join(folder, 'docs/index.md'), 'docs');
    const paths = ['.env.example', '.gitignore', 'docs/index.md'];
    const changes = await copies.listChanges(shop, 1);
    expect(changes.map(({ path }) => path)).toEqual(paths);
    await copies.merge(shop, 1, 'docs: add docs');
    const files = await runGit(shop, 'show', '--name-only', '--format=');
    expect(files.split('\n')).toEqual(paths);
  });

  it('keeps a file you committed although it is ignored', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    write(join(folder, 'web/a.ts'), 'agent\n');
    write(join(shop, 'web/a.ts'), 'yours\n');
    write(join(shop, 'keep.log'), 'log');
    await runGit(shop, 'add', '--force', 'keep.log', 'web/a.ts');
    await runGit(shop, 'commit', '--quiet', '-m', 'feat: keep a log');
    expect((await copies.merge(shop, 1, 'feat: a')).conflicts).toHaveLength(1);
    write(join(folder, 'web/a.ts'), 'both\n');
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({ conflicts: [] });
    expect(await runGit(shop, 'ls-files', 'keep.log')).toBe('keep.log');
    expect(read(shop, 'keep.log')).toBe('log');
  });

  it('never takes what it put there itself', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    write(join(folder, 'web/b.ts'), 'new');
    write(join(folder, '.gitignore'), '');
    write(join(shop, '.gitignore'), '');
    await runGit(shop, 'commit', '--quiet', '-am', 'chore: ignore nothing');
    const paths = async () =>
      (await copies.listChanges(shop, 1)).map(({ path }) => path);
    expect(await paths()).toEqual(['.gitignore', 'web/b.ts']);
    await runGit(folder, 'add', '-A');
    expect(await paths()).toEqual(['.gitignore', 'web/b.ts']);
    await runGit(folder, 'add', '-A');
    await copies.merge(shop, 1, 'feat: b');
    const files = await runGit(shop, 'show', '--name-only', '--format=');
    expect(files).toBe('web/b.ts');
  });

  it('runs your hooks once, for the commit you keep', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    write(join(folder, 'web/b.ts'), 'new');
    await commit(shop, 'one\ntwo\nfour\n');
    const hook = join(shop, '.git/hooks/pre-commit');
    write(
      hook,
      '#!/bin/sh\necho x >> "$(git rev-parse --git-common-dir)/ran"\n'
    );
    await copies.merge(shop, 1, 'feat: b');
    expect(read(shop, '.git/ran')).toBe('x');
    await copies.remove(shop, 1);
    const again = await copies.open(shop, 2, []);
    write(join(again.folder, 'web/c.ts'), 'new');
    write(hook, '#!/bin/sh\necho no; exit 1\n');
    await expect(copies.merge(shop, 2, 'feat: c')).rejects.toThrow('no');
    expect(existsSync(join(shop, 'web/c.ts'))).toBe(false);
    write(hook, '#!/bin/sh\n');
    await copies.merge(shop, 2, 'feat: c');
    expect(await runGit(shop, 'log', '-1', '--format=%s')).toBe('feat: c');
  });

  it('names what clashes, and merges once that is solved', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    write(join(folder, 'web/a.ts'), 'one\nagent\nthree\n');
    await commit(shop, 'one\nyours\nthree\n');
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({
      conflicts: ['web/a.ts'],
    });
    expect(read(shop, 'web/a.ts')).toBe('one\nyours\nthree');
    expect(read(folder, 'web/a.ts')).toContain('<<<<<<<');
    await runGit(folder, 'add', '-A');
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({
      conflicts: ['web/a.ts'],
    });
    write(join(folder, 'web/a.ts'), 'one\nboth\nthree\n');
    const [change] = await copies.listChanges(shop, 1);
    expect(change?.patch).toContain('+both');
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({ conflicts: [] });
    expect(read(shop, 'web/a.ts')).toBe('one\nboth\nthree');
  });

  it('does not write over changes you did not commit', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    write(join(folder, 'web/a.ts'), 'agent\n');
    write(join(shop, 'web/a.ts'), 'mine\n');
    await expect(copies.merge(shop, 1, 'feat: a')).rejects.toThrow(
      'replace your own web/a.ts'
    );
    expect(read(shop, 'web/a.ts')).toBe('mine');
    await runGit(shop, 'checkout', '--quiet', '.');
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({ conflicts: [] });
    expect(read(shop, 'web/a.ts')).toBe('agent');
  });

  it('does not write over a file of yours that git ignores', async () => {
    const { shop } = await start();
    write(join(shop, '.gitignore'), 'node_modules/\n.env*\ndocs/\n');
    await runGit(shop, 'commit', '--quiet', '-am', 'chore: ignore docs');
    const { folder } = await copies.open(shop, 1, []);
    write(join(shop, '.env.example'), 'mine');
    write(join(shop, 'docs/index.md'), 'mine too');
    write(join(folder, '.gitignore'), 'node_modules/\n.env\n');
    write(join(folder, '.env.example'), 'KEY=');
    write(join(folder, 'docs/index.md'), 'docs');
    await expect(copies.merge(shop, 1, 'feat: a')).rejects.toThrow(
      'replace your own .env.example, docs/index.md'
    );
    expect(read(shop, '.env.example')).toBe('mine');
    expect(read(shop, 'docs/index.md')).toBe('mine too');
    expect(read(shop, '.gitignore')).toContain('docs/');
    rmSync(join(shop, '.env.example'));
    rmSync(join(shop, 'docs'), { recursive: true });
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({ conflicts: [] });
    expect(read(shop, '.env.example')).toBe('KEY=');
    expect(read(shop, 'docs/index.md')).toBe('docs');
  });

  it('keeps a file you chose and committed before the work started', async () => {
    const { shop } = await start();
    await runGit(shop, 'add', '--force', 'web/.env');
    await runGit(shop, 'commit', '--quiet', '-m', 'chore: keep it');
    write(join(shop, 'web/.env'), 'KEY=not committed');
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    write(join(folder, 'web/b.ts'), 'new');
    const changes = await copies.listChanges(shop, 1);
    expect(changes.map(({ path }) => path)).toEqual(['web/b.ts']);
    await copies.merge(shop, 1, 'feat: b');
    const files = await runGit(shop, 'show', '--name-only', '--format=');
    expect(files).toBe('web/b.ts');
    expect(read(shop, 'web/.env')).toBe('KEY=not committed');
  });

  it.each([
    ['still ignored', 'node_modules/\n.env\n'],
    ['no longer ignored', 'node_modules/\n'],
  ])('keeps a file you chose and committed later, %s', async (_, rules) => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    write(join(folder, '.gitignore'), rules);
    write(join(folder, 'web/a.ts'), 'agent\n');
    write(join(shop, 'web/a.ts'), 'yours\n');
    write(join(shop, 'web/.env'), 'KEY=2');
    await runGit(shop, 'add', '--force', 'web/.env', 'web/a.ts');
    await runGit(shop, 'commit', '--quiet', '-m', 'chore: keep it');
    const paths = async () =>
      (await copies.listChanges(shop, 1)).map(({ path }) => path);
    expect(await paths()).toEqual(['.gitignore', 'web/a.ts']);
    const clash = { conflicts: ['web/a.ts'] };
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual(clash);
    expect(await paths()).toEqual(['.gitignore', 'web/a.ts']);
    write(join(shop, 'web/.env'), 'KEY=3');
    await runGit(shop, 'commit', '--quiet', '-am', 'chore: change it');
    write(join(folder, 'web/a.ts'), 'both\n');
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({ conflicts: [] });
    const files = await runGit(shop, 'show', '--name-only', '--format=');
    expect(files.split('\n')).toEqual(['.gitignore', 'web/a.ts']);
    expect(read(shop, 'web/.env')).toBe('KEY=3');
  });

  it('shows a file you chose once an agent changed and shared it', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    write(join(folder, 'web/.env'), 'KEY=agent');
    write(join(folder, 'web/b.ts'), 'new');
    const paths = async () =>
      (await copies.listChanges(shop, 1)).map(({ path }) => path);
    expect(await paths()).toEqual(['web/b.ts']);
    write(join(folder, '.gitignore'), 'node_modules/\n.env\n!.env.example\n');
    await runGit(folder, 'add', '--force', 'web/.env');
    expect(await paths()).toEqual(['.gitignore', 'web/b.ts']);
    write(join(folder, '.gitignore'), 'node_modules/\n');
    expect(await paths()).toEqual(['.gitignore', 'web/.env', 'web/b.ts']);
    await expect(copies.merge(shop, 1, 'feat: b')).rejects.toThrow(
      'replace your own web/.env'
    );
    expect(read(shop, 'web/.env')).toBe('KEY=1');
  });

  it('leaves out an edited file you chose when your rule is new', async () => {
    const { shop } = await start();
    write(join(shop, '.gitignore'), 'node_modules/\n');
    await runGit(shop, 'commit', '--quiet', '-am', 'chore: ignore less');
    write(join(shop, '.gitignore'), 'node_modules/\n.env\n');
    for (const place of ['web', 'api']) {
      const request = await copies.reserve(shop, 1);
      const { folder } = await copies.open(shop, request, ['web/.env']);
      write(join(folder, 'web/.env'), 'KEY=agent');
      write(join(folder, 'other/.env'), 'KEY=agent');
      write(join(folder, place, '.gitignore'), 'dist/\n');
      const changes = await copies.listChanges(shop, request);
      const file = `${place}/.gitignore`;
      expect(changes.map(({ path }) => path)).toEqual([file]);
      const done = await copies.merge(shop, request, 'feat: a');
      expect(done).toEqual({ conflicts: [] });
      const files = await runGit(shop, 'show', '--name-only', '--format=');
      expect(files).toBe(file);
      expect(read(folder, 'web/.env')).toBe('KEY=agent');
    }
    expect(read(shop, 'web/.env')).toBe('KEY=1');
  });

  it.each([
    ['new', 'node_modules/\n'],
    ['old', 'node_modules/\n.env\n'],
  ])('names a clash in a file you chose, with a %s rule', async (_, rules) => {
    const { shop } = await start();
    write(join(shop, '.gitignore'), rules);
    await runGit(shop, 'commit', '--quiet', '--allow-empty', '-am', 'chore: a');
    write(join(shop, '.gitignore'), 'node_modules/\n.env\n*.log\n');
    const { folder } = await copies.open(shop, 1, ['web/.env']);
    write(join(folder, 'web/.env'), 'KEY=agent');
    write(join(shop, 'web/.env'), 'KEY=2');
    await runGit(shop, 'add', '--force', 'web/.env', '.gitignore');
    await runGit(shop, 'commit', '--quiet', '-m', 'chore: share it');
    const clash = { conflicts: ['web/.env'] };
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual(clash);
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual(clash);
    write(join(folder, 'web/.env'), 'KEY=both');
    expect(await copies.merge(shop, 1, 'feat: a')).toEqual({ conflicts: [] });
    expect(read(shop, 'web/.env')).toBe('KEY=both');
  });

  it('does not hold up other work with a slow hook', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    const other = await copies.open(shop, 2, []);
    write(join(folder, 'web/b.ts'), 'new');
    write(join(other.folder, 'web/c.ts'), 'new');
    const go = join(shop, '.git/go');
    write(
      join(shop, '.git/hooks/pre-commit'),
      '#!/bin/sh\nuntil [ -f "$(git rev-parse --git-common-dir)/go" ]; do sleep 0.1; done\n'
    );
    const merges = [
      copies.merge(shop, 1, 'feat: b'),
      copies.merge(shop, 2, 'feat: c'),
    ];
    expect(await copies.reserve(shop, 1)).toBe(3);
    expect(await copies.listChanges(shop, 2)).toHaveLength(1);
    await copies.remove(shop, 3);
    write(go, '');
    const done = { conflicts: [] };
    expect(await Promise.all(merges)).toEqual([done, done]);
    expect(await runGit(shop, 'log', '--format=%s')).toBe(
      'feat: c\nfeat: b\nchore: start'
    );
  });

  it('gives projects with the same git history their own numbers', async () => {
    const { root, shop } = await start();
    const twin = join(root, 'twin');
    await runGit(shop, 'worktree', 'add', '--quiet', '-b', 'twin', twin);
    const all = [shop, twin, shop, twin].map((each) => copies.reserve(each, 1));
    expect(await Promise.all(all)).toEqual([1, 2, 3, 4]);
  });

  it('merges everything while somebody looks at the changes', async () => {
    const { shop } = await start();
    const { folder } = await copies.open(shop, 1, []);
    const names = Array.from({ length: 30 }, (_, i) => `new/${i + 10}.ts`);
    for (const name of names) write(join(folder, name), 'new');
    const looks = [1, 2, 3].map(() => copies.listChanges(shop, 1));
    const merged = copies.merge(shop, 1, 'feat: b');
    const after = copies.listChanges(shop, 1);
    for (const changes of await Promise.all(looks)) {
      expect(changes).toHaveLength(names.length);
    }
    expect(await merged).toEqual({ conflicts: [] });
    expect(await after).toEqual([]);
    const gone = copies.remove(shop, 1);
    expect(await copies.listChanges(shop, 1)).toEqual([]);
    await gone;
    const files = await runGit(shop, 'show', '--name-only', '--format=');
    expect(files.split('\n')).toEqual(names);
  });

  it('needs a commit to copy from', async () => {
    const { root, shop } = await start();
    const empty = join(root, 'empty');
    mkdirSync(empty);
    expect(await copies.canCopy(empty)).toBe(false);
    await runGit(empty, 'init', '--quiet');
    expect(await copies.canCopy(empty)).toBe(false);
    expect(await copies.canCopy(shop)).toBe(true);
  });
});
