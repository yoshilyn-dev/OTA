import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';
import { z } from 'zod';

import { createStore } from './createStore';

const schema = z.object({ step: z.enum(['one', 'two']) });
let folder: string;
let file: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'office-store-'));
  file = join(folder, 'a.json');
});
afterEach(() => rmSync(folder, { recursive: true }));

it('starts empty and keeps what is changed', async () => {
  const store = createStore(file, schema, { step: 'one' });
  expect(await store.read()).toEqual({ step: 'one' });
  expect(readdirSync(folder)).toEqual([]);
  await store.change(() => ({ step: 'two' }));
  expect(await store.read()).toEqual({ step: 'two' });
  expect(readdirSync(folder)).toEqual(['a.json']);
});

it('keeps a file it cannot read under another name', async () => {
  const text = '{ "step": "three" }';
  writeFileSync(file, text);
  const store = createStore(file, schema, { step: 'one' });
  expect(await store.read()).toEqual({ step: 'one' });
  await store.change(() => ({ step: 'two' }));
  await store.change(() => ({ step: 'one' }));
  const kept = readdirSync(folder).filter((name) => name !== 'a.json');
  expect(kept).toEqual([expect.stringMatching(/^a\.json\.\d+\.damaged$/)]);
  expect(readFileSync(join(folder, kept[0] ?? ''), 'utf8')).toBe(text);
});
