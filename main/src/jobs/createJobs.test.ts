import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

import { createProcesses } from '../createProcesses';

import { createJobs } from './createJobs';

const project = mkdtempSync(join(tmpdir(), 'office-jobs-'));
mkdirSync(join(project, 'inner'));
const write = (name: string, code: string) =>
  writeFileSync(join(project, name), code);
write('say.cjs', "console.log('hello ü'); console.error('and this')");
write('fail.cjs', "console.log('oh no'); process.exit(3)");
write('forever.cjs', 'console.log(process.pid); setInterval(() => {}, 1000)');
write(
  'server.cjs',
  "require('node:child_process').spawn(process.execPath, ['forever.cjs'], { stdio: 'inherit' })"
);
write(
  'crash.cjs',
  "console.log(process.pid); setInterval(() => { if (require('node:fs').existsSync('crash')) { console.log('my last words'); process.exitCode = 1; process.exit(); } }, 20)"
);
write('inner/where.cjs', 'console.log(process.cwd())');

const isRunning = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};
const SOON = { interval: 20, timeout: 8000 };

describe('createJobs', () => {
  const processes = createProcesses();
  const checkFolder = vi.fn(async () => {});
  const jobs = createJobs({ checkFolder, processes });
  const run = (command: string, folder = '') =>
    jobs.start({ project, folder, command });
  const look = (id: string) => jobs.list().find((job) => job.id === id);
  const say = (id: string) => jobs.read(id).lines.join('\n');
  const ended = async (id: string) => {
    await expect.poll(() => look(id)?.state, SOON).not.toBe('running');
    return look(id);
  };
  const findPid = async (id: string) => {
    await expect.poll(() => say(id), SOON).toMatch(/^\d+$/);
    return Number(say(id));
  };

  afterEach(() => checkFolder.mockReset());
  afterAll(async () => {
    await processes.closeAll(0);
    rmSync(project, { recursive: true, force: true, maxRetries: 5 });
  });

  it('shows what a command says, and that it is done', async () => {
    const { id } = await run('node say.cjs');
    expect(jobs.findMood()).toBe('background');
    expect(await ended(id)).toMatchObject({ state: 'done', code: 0 });
    await expect.poll(() => say(id), SOON).toContain('hello ü');
    await expect.poll(() => say(id), SOON).toContain('and this');
    expect(jobs.findMood()).toBe('quiet');
  });

  it('tells when a command failed', async () => {
    const { id } = await run('node fail.cjs');
    expect(await ended(id)).toMatchObject({ state: 'failed', code: 3 });
    const unknown = await run('no-such-program-at-all');
    expect((await ended(unknown.id))?.state).toBe('failed');
    await expect
      .poll(() => jobs.read(unknown.id).lines.length, SOON)
      .not.toBe(0);
  });

  it('runs in the folder you picked', async () => {
    const { id } = await run('node where.cjs', 'inner');
    await ended(id);
    await expect.poll(() => say(id), SOON).toMatch(/inner$/);
  });

  it('stops a command with everything it started', async () => {
    const { id } = await run('node server.cjs');
    const pid = await findPid(id);
    expect(isRunning(pid)).toBe(true);
    await jobs.stop(id);
    expect(look(id)?.state).toBe('stopped');
    await expect.poll(() => isRunning(pid), SOON).toBe(false);
    await jobs.stop(id);
  });

  it('stops everything when the app closes', async () => {
    const { id } = await run('node server.cjs');
    const pid = await findPid(id);
    await processes.closeAll(0);
    await expect.poll(() => isRunning(pid), SOON).toBe(false);
    await ended(id);
  });

  it('replaces an earlier try of the same command', async () => {
    const first = await run('node fail.cjs');
    await ended(first.id);
    const second = await run('node fail.cjs');
    const third = await run('node fail.cjs');
    expect(look(first.id)).toBeUndefined();
    expect(look(second.id) && look(third.id)).toBeDefined();
    await ended(third.id);
  });

  it('still shows a command that ran longer than many others', async () => {
    const { id } = await run('node crash.cjs');
    await findPid(id);
    for (let i = 0; i < 9; i += 1) {
      await ended((await run(`echo ${i}`)).id);
    }
    writeFileSync(join(project, 'crash'), '');
    expect(await ended(id)).toMatchObject({ state: 'failed', code: 1 });
    await expect.poll(() => say(id), SOON).toContain('my last words');
    const left = jobs.list().filter(({ state }) => state !== 'running');
    expect(left).toHaveLength(8);
  });

  it('takes one off the list, and stops it first', async () => {
    const { id } = await run('node forever.cjs');
    const pid = await findPid(id);
    await jobs.remove(id);
    expect(look(id)).toBeUndefined();
    await expect.poll(() => isRunning(pid), SOON).toBe(false);
    expect(() => jobs.read(id)).toThrow('no longer');
  });

  it('starts nothing outside the project, or in one you do not trust', async () => {
    const before = jobs.list().length;
    await expect(run('node say.cjs', '..')).rejects.toThrow('not in this');
    await expect(run('node say.cjs', 'gone')).rejects.toThrow('not in this');
    checkFolder.mockRejectedValue(new Error('Trust it first.'));
    await expect(run('node say.cjs')).rejects.toThrow('Trust it first.');
    await expect(jobs.listScripts(project)).rejects.toThrow('Trust it first.');
    expect(jobs.list()).toHaveLength(before);
  });
});
