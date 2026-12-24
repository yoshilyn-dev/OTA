import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { findAgentEffort } from './findAgentEffort';

const root = mkdtempSync(join(tmpdir(), 'office-agents-'));
const project = join(root, 'project');
const user = join(root, 'user');
const write = (folder: string, file: string, fields: string) => {
  mkdirSync(join(folder, 'agents'), { recursive: true });
  writeFileSync(join(folder, 'agents', file), `---\n${fields}\n---\nWork.`);
};
write(project, 'a.md', 'name: deep\neffort: high');
write(project, 'b.md', 'name: plain\neffort: huge');
write(user, 'c.md', 'name: deep\neffort: low');
write(user, 'd.md', 'name: mine\neffort: max');

describe('findAgentEffort', () => {
  afterAll(() => rmSync(root, { recursive: true }));

  it.each([
    ['prefers the first folder', 'deep', 'high'],
    ['falls back to the next folder', 'mine', 'max'],
    ['ignores a level that does not exist', 'plain', undefined],
  ])('%s', async (_, name, effort) => {
    expect(await findAgentEffort(name, [project, user])).toBe(effort);
  });
  it('says so when the agent does not exist', async () => {
    await expect(findAgentEffort('ghost', [project, user])).rejects.toThrow(
      'no agent called ghost'
    );
  });
});
