import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const PATIENCE = 120_000;

export const feedGit = async (
  folder: string,
  input: string,
  ...args: string[]
) => {
  const running = run('git', ['-C', folder, ...args], {
    timeout: PATIENCE,
    windowsHide: true,
    maxBuffer: 100_000_000,
  });
  // Git can be done before it read all of it.
  running.child.stdin?.on('error', () => undefined).end(input);
  try {
    return (await running).stdout.trimEnd();
  } catch (error) {
    const { stderr, stdout } = error as { stderr?: string; stdout?: string };
    const said = [stderr, stdout].filter(Boolean).join('\n').trim();
    const { code } = error as { code?: unknown };
    throw Object.assign(new Error(said || 'Git could not be started.'), {
      code,
    });
  }
};

export const runGit = (folder: string, ...args: string[]) =>
  feedGit(folder, '', ...args);
