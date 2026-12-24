import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const PATIENCE = 5000;

type Git = { branch: string | null; changed: number | null };

/** Git runs programs named in the folder's settings: trusted folders only. */
export const readGit = async (folder: string): Promise<Git> => {
  try {
    const { stdout } = await run(
      'git',
      [
        '--no-optional-locks',
        '-C',
        folder,
        'status',
        '--porcelain=v2',
        '--branch',
      ],
      { timeout: PATIENCE, windowsHide: true, maxBuffer: 20_000_000 }
    );
    const lines = stdout.split('\n').filter(Boolean);
    const head = lines.find((line) => line.startsWith('# branch.head '));
    return {
      branch: head?.slice('# branch.head '.length) ?? null,
      changed: lines.filter((line) => !line.startsWith('#')).length,
    };
  } catch {
    return { branch: null, changed: null };
  }
};
