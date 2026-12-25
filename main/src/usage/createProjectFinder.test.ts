import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { createProjectFinder } from './createProjectFinder';

let folder: string;
let shop: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'office-finder-'));
  shop = join(folder, 'shop');
  mkdirSync(join(shop, '.git'), { recursive: true });
});
afterEach(() => rmSync(folder, { recursive: true }));

it('counts a subfolder for the project it is in', () => {
  const find = createProjectFinder();
  expect(find(shop)).toBe(shop);
  expect(find(join(shop, 'web', 'src'))).toBe(shop);
});

it('counts the copy of a ticket for its project', () => {
  const plain = join(folder, 'plain');
  const find = createProjectFinder();
  const copy = join('.claude', 'worktrees', 'office-1', 'web');
  expect(find(join(shop, copy))).toBe(shop);
  expect(find(join(plain, copy))).toBe(plain);
});

it('keeps a folder without git as it is, also when it is gone', () => {
  const gone = join(folder, 'gone', 'src');
  expect(createProjectFinder()(gone)).toBe(gone);
});

it('sees one folder in two spellings', () => {
  const find = createProjectFinder();
  expect(find('Q:\\Notes')).toBe('Q:\\Notes');
  expect(find('q:\\notes')).toBe('Q:\\Notes');
});
