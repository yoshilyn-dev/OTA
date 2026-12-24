import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, expect, it } from 'vitest';

import { readRules } from './readRules';

const root = mkdtempSync(join(tmpdir(), 'office-rules-'));
afterAll(() => rmSync(root, { recursive: true }));

it('puts the rules of both files together', async () => {
  const none = { allow: [], ask: [], deny: [] };
  expect(await readRules(root)).toEqual(none);
  const write = (name: string, value: unknown) => {
    mkdirSync(join(root, '.claude'), { recursive: true });
    writeFileSync(join(root, '.claude', name), JSON.stringify(value));
  };
  write('settings.json', { permissions: { ask: ['Bash(git push:*)'] } });
  write('settings.local.json', {
    model: 'opus',
    permissions: { ask: ['Read(.env)'], allow: ['Bash(ls)'] },
  });
  expect(await readRules(root)).toEqual({
    allow: ['Bash(ls)'],
    ask: ['Bash(git push:*)', 'Read(.env)'],
    deny: [],
  });
  write('settings.json', { hooks: {} });
  expect((await readRules(root)).ask).toEqual(['Read(.env)']);
});
