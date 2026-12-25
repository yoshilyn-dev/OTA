import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createUpdate } from './createUpdate';

describe('createUpdate', () => {
  let root = '';
  let at = 0;
  const write = (file: string, text: string) => {
    at += 1;
    writeFileSync(join(root, file), text);
    utimesSync(join(root, file), at, at);
  };
  const build = (program: string, page: string) => {
    write('main/index.js', program);
    write('preload/index.cjs', '');
    write('renderer/index.html', page);
  };
  const open = () =>
    createUpdate({ build: root, manifest: join(root, 'package.json') });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'office-update-'));
    for (const folder of ['main', 'preload', 'renderer']) {
      mkdirSync(join(root, folder));
    }
    write('package.json', '{ "version": "0.2.0" }');
    build('one', 'one');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('finds a newer build, also when only the window changed', async () => {
    const find = await open();
    expect(await find()).toBeNull();
    build('one', 'two');
    const next = await find();
    expect(next?.version).toBe('0.2.0');
    build('two', 'two');
    expect((await find())?.id).not.toBe(next?.id);
  });
  it('says nothing when the same was built again', async () => {
    const find = await open();
    build('one', 'one');
    expect(await find()).toBeNull();
  });
  it('offers a restart when it was opened in the middle of a build', async () => {
    rmSync(join(root, 'renderer/index.html'));
    const find = await open();
    expect(await find()).toBeNull();
    write('renderer/index.html', 'two');
    expect(await find()).not.toBeNull();
  });
  it('waits until the last file is written', async () => {
    const find = await open();
    writeFileSync(join(root, 'renderer/index.html'), 'two');
    expect(await find()).toBeNull();
    await expect.poll(find, { timeout: 4000 }).not.toBeNull();
  });
  it('waits until the build is complete', async () => {
    const find = await open();
    write('main/index.js', 'two');
    expect(await find()).toBeNull();
    rmSync(join(root, 'renderer/index.html'));
    expect(await find()).toBeNull();
    write('renderer/index.html', 'two');
    expect(await find()).not.toBeNull();
  });
});
