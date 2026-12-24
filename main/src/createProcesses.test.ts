import { spawn } from 'node:child_process';
import { once } from 'node:events';

import { describe, expect, it } from 'vitest';

import { createProcesses } from './createProcesses';

const startNode = (script: string) =>
  spawn(process.execPath, ['-e', script], { windowsHide: true });

const isRunning = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

describe('createProcesses', () => {
  it('ends a stuck program and the ones it started', async () => {
    const processes = createProcesses();
    const forever = 'setInterval(() => {}, 1000)';
    const parent = processes.add(
      startNode(
        `const c = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(forever)}]); console.log(c.pid); ${forever}`
      )
    );
    const [line] = await once(parent.stdout, 'data');
    const child = Number(String(line));
    expect(isRunning(child)).toBe(true);

    await processes.closeAll(50);
    await expect.poll(() => isRunning(child)).toBe(false);
    expect(isRunning(parent.pid ?? 0)).toBe(false);
  });

  it('does not wait when nothing is running', async () => {
    const processes = createProcesses();
    const child = processes.add(startNode(''));
    await once(child, 'exit');
    const before = performance.now();
    await processes.closeAll();
    expect(performance.now() - before).toBeLessThan(500);
  });
});
