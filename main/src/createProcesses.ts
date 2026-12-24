import { type ChildProcess, execFile } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const GRACE = 1500;
const run = promisify(execFile);

export const createProcesses = () => {
  const running = new Set<ChildProcess>();

  return {
    add: <T extends ChildProcess>(child: T): T => {
      running.add(child);
      child.once('exit', () => running.delete(child));
      child.once('error', () => running.delete(child));
      return child;
    },
    closeAll: async (grace = GRACE) => {
      const all = [...running];
      const finished = Promise.allSettled(
        all.map((child) => once(child, 'exit'))
      );
      await Promise.race([finished, sleep(grace)]);
      // Windows does not end a program's own children with it, so /T is needed.
      await Promise.allSettled(
        [...running].map(({ pid }) =>
          run('taskkill', ['/pid', String(pid), '/t', '/f'])
        )
      );
    },
  };
};
