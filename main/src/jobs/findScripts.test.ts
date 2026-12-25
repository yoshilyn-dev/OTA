import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { findScripts } from './findScripts';

const root = mkdtempSync(join(tmpdir(), 'office-scripts-'));
const add = (folder: string, scripts: unknown, ...files: string[]) => {
  const path = join(root, folder);
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'package.json'), JSON.stringify({ scripts }));
  for (const file of files) writeFileSync(join(path, file), '');
};
add('many/blog', { dev: 'vite' }, 'pnpm-lock.yaml');
add('many/shop', { build: 'x' }, 'yarn.lock');
add('many/shop/client', { start: 'expo start' });
add('many/shop/client/deep', { lost: 'x' });
add('many/node_modules', { no: 'x' });
add('many/.cache', { no: 'x' });
add('many/empty', {});
add('one', {
  dev: 'vite',
  predev: 'echo first',
  preview: 'vite preview',
  'two words': 'x',
});
mkdirSync(join(root, 'broken'));
writeFileSync(join(root, 'broken/package.json'), '{ nope');

describe('findScripts', () => {
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('looks two folders deep, and always names the project itself', async () => {
    const found = await findScripts(join(root, 'many'));
    expect(found.map(({ folder }) => folder)).toEqual([
      '',
      'blog',
      'shop',
      'shop/client',
    ]);
  });
  it('uses the tool that the folder uses, or the one above it', async () => {
    const found = await findScripts(join(root, 'many'));
    expect(
      found.flatMap(({ scripts }) => scripts.map(({ command }) => command))
    ).toEqual(['pnpm run dev', 'yarn run build', 'yarn run start']);
  });
  it('leaves out what runs by itself', async () => {
    const [found] = await findScripts(join(root, 'one'));
    expect(found?.scripts).toEqual([
      { name: 'dev', does: 'vite', command: 'npm run dev' },
      { name: 'preview', does: 'vite preview', command: 'npm run preview' },
      { name: 'two words', does: 'x', command: 'npm run "two words"' },
    ]);
  });
  it('has nothing to offer when the file is broken or not there', async () => {
    const nothing = [{ folder: '', scripts: [] }];
    expect(await findScripts(join(root, 'broken'))).toEqual(nothing);
    expect(await findScripts(join(root, 'gone'))).toEqual(nothing);
  });
});
