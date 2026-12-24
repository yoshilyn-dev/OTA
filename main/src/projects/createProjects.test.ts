import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { createProjects } from './createProjects';

const root = mkdtempSync(join(tmpdir(), 'office-projects-'));
const folder = (name: string) => {
  const path = join(root, name);
  mkdirSync(path);
  return path;
};
const shop = folder('shop');
const blog = folder('blog');
folder('AppData');
const scratch = folder('AppData/scratch');
mkdirSync(join(shop, 'src'));
mkdirSync(join(shop, 'node_modules'));
writeFileSync(join(shop, 'a.txt'), '');

const chat = (project: string, lastUsed: number) => ({
  id: '',
  title: '',
  first: '',
  project,
  projectName: '',
  startedAt: null,
  lastUsed,
});
const create = (file: string) =>
  createProjects({
    file: join(root, file),
    readTrusted: async () => [blog],
    appData: join(root, 'AppData'),
    listChats: async () => [
      chat(blog, 5),
      chat(blog.toUpperCase(), 9),
      chat(join(root, 'gone'), 99),
      chat(scratch, 99),
    ],
  });

describe('createProjects', () => {
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('lists folders from past chats once, without the missing ones', async () => {
    const list = await create('one.json').list();
    expect(list).toMatchObject([{ lastUsed: 9, branch: null, changed: null }]);
  });
  it('remembers what you add and take off, whatever the letter case', async () => {
    await create('two.json').add(shop);
    await create('two.json').remove(blog.toLowerCase());
    const names = (await create('two.json').list()).map(({ name }) => name);
    expect(names).toEqual(['shop']);
    await create('two.json').add(blog);
    expect(await create('two.json').list()).toHaveLength(2);
  });
  it('shows a folder of another program only if you add it', async () => {
    await create('five.json').add(scratch);
    const names = (await create('five.json').list()).map(({ name }) => name);
    expect(names).toContain('scratch');
  });
  it('shows what is in a folder, folders first', async () => {
    const { entries } = await create('three.json').detail(shop);
    expect(entries).toEqual(['src/', 'a.txt']);
  });
  it('lets Claude start only in a folder you trust', async () => {
    const projects = create('four.json');
    await projects.check(join(blog.toUpperCase()));
    await expect(projects.check(shop)).rejects.toThrow('say you trust it');
    expect(await projects.detail(shop)).toMatchObject({ trusted: false });
    await projects.trust(shop);
    await projects.add(shop);
    await projects.check(join(shop, 'src'));
    expect(await projects.detail(shop)).toMatchObject({ trusted: true });
  });
  it('does not run git in a folder you do not trust', async () => {
    const wild = folder('wild');
    const git = (...args: string[]) =>
      execFileSync('git', ['-C', wild, ...args]);
    git('init', '-q', '-b', 'main');
    writeFileSync(join(wild, 'a.txt'), 'one');
    git('add', 'a.txt');
    const mark = join(root, 'ran.txt').replaceAll('\\', '/');
    git('config', 'filter.x.clean', `echo ran > '${mark}'; cat`);
    writeFileSync(join(wild, '.gitattributes'), '* filter=x');
    writeFileSync(join(wild, 'a.txt'), 'two');

    const projects = create('six.json');
    await projects.add(wild);
    await projects.list();
    expect(await projects.detail(wild)).toMatchObject({ branch: null });
    expect(existsSync(mark)).toBe(false);
    await projects.trust(wild);
    expect(await projects.detail(wild)).toMatchObject({ branch: 'main' });
    expect(existsSync(mark)).toBe(true);
  });
  it('says so when a folder is gone', async () => {
    const gone = create('three.json').detail(join(root, 'gone'));
    await expect(gone).rejects.toThrow('could not be opened');
  });
});
