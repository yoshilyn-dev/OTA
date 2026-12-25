import { createReadStream, existsSync } from 'node:fs';
import { lstat } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { buffer } from 'node:stream/consumers';

import { checkGit } from '../board/checkGit';
import { LONGEST, readPatches } from '../copies/readPatches';
import { isInside } from '../isInside';
import { runGit } from '../runGit';

import type { ProjectChangesSchema, RequestPayload } from '~shared/contract';

/** Windows does not start a program with much more text than this. */
const LONGEST_COMMAND = 25_000;
/** Git looks this far for a zero byte to tell that a file is not text. */
const BINARY_WITHIN = 8000;
const NEW = '??';
const NAMED = '--literal-pathspecs';
const LOOK = ['--no-optional-locks', '-c', 'core.quotePath=false'];

/** Git ends with 1 when there is no answer. */
const ask = (project: string, ...args: string[]) =>
  runGit(project, ...args).catch((error) => {
    if (error.code === 1) return '';
    throw error;
  });

const isRepo = async (project: string) => {
  try {
    const answer = await runGit(project, 'rev-parse', '--is-inside-work-tree');
    return answer === 'true';
  } catch (error) {
    if (/not a git repository/i.test(String(error))) return false;
    throw error;
  }
};

const findBranch = async (project: string) => {
  const name = await ask(project, 'symbolic-ref', '--quiet', 'HEAD');
  return name.replace(/^refs\/heads\//, '') || null;
};

const listRemotes = async (project: string) =>
  (await runGit(project, 'remote')).split('\n').filter(Boolean);

const readStatus = async (project: string) => {
  const inside = await runGit(project, 'rev-parse', '--show-prefix');
  const list = await runGit(
    project,
    ...[...LOOK, 'status', '--porcelain', '-z', '--untracked-files=all'],
    ...['--no-renames', '--', '.']
  );
  return list
    .split('\0')
    .filter((entry) => entry && !entry.endsWith('/'))
    .map((entry) => ({
      mark: entry.slice(0, 2),
      path: entry.slice(3 + inside.length),
    }));
};

const readDiff = async (project: string) => {
  const head = await ask(project, 'rev-parse', '--verify', '--quiet', 'HEAD');
  // Before the first commit, everything is compared with an empty folder.
  const start =
    head || (await runGit(project, 'hash-object', '-t', 'tree', '--stdin'));
  return runGit(
    project,
    // Git would write to the index after a look at files that are the same.
    ...[...LOOK, '-c', 'diff.autoRefreshIndex=false', 'diff', start],
    ...['--relative', '--no-renames', '--no-color', '--no-ext-diff'],
    ...['--src-prefix=a/', '--dst-prefix=b/', '--', '.']
  );
};

/** Git only shows these after `git add`, which would write to the index. */
const readNew = async (file: string) => {
  if (!(await lstat(file)).isFile()) return '';
  const bytes = await buffer(createReadStream(file, { end: LONGEST - 1 }));
  const isBinary = bytes.subarray(0, BINARY_WITHIN).includes(0);
  if (!bytes.length || isBinary) return '';
  const lines = bytes.toString().replace(/\n$/, '').split('\n');
  const text = lines.map((line) => `+${line}`).join('\n');
  return `@@ -0,0 +1,${lines.length} @@\n${text}`.slice(0, LONGEST);
};

const checkPath = (project: string, path: string) => {
  const file = resolve(project, path);
  const isOwn = isInside(file, project) && !isInside(project, file);
  if (isOwn && !isAbsolute(path)) return;
  throw new Error(`${path} is not a file in this project.`);
};

const runChecked = (project: string, ...args: string[]) => {
  const words = ['git', NAMED, ...args];
  const place = { cwd: project, root: project, mayCommit: true };
  if (checkGit(words, place)) {
    throw new Error(
      'A folder, or a file with * ? $ ` or {} in its name, can’t be committed here. Untick it, then try again.'
    );
  }
  return runGit(project, NAMED, ...args);
};

export const createChanges = () => {
  const list = async (project: string): Promise<ProjectChangesSchema> => {
    if (!(await isRepo(project))) {
      return { files: [], branch: null, hasRemote: false, isRepo: false };
    }
    const [status, diff, branch, remotes] = await Promise.all([
      readStatus(project),
      readDiff(project),
      findBranch(project),
      listRemotes(project),
    ]);
    const changed = new Set(status.map(({ path }) => path));
    const files = readPatches(diff).filter(({ path }) => changed.has(path));
    const shown = new Set(files.map(({ path }) => path));
    for (const { mark, path } of status) {
      if (mark !== NEW || shown.has(path)) continue;
      const patch = await readNew(join(project, path)).catch(() => '');
      files.push({ path, kind: 'new', patch });
    }
    return { files, branch, hasRemote: remotes.length > 0, isRepo: true };
  };

  const commit = async (work: RequestPayload<'commitProject'>) => {
    const { project, paths, message } = work;
    for (const path of paths) checkPath(project, path);
    if (message.length + paths.join('   ').length > LONGEST_COMMAND) {
      throw new Error('That is too much for one commit. Tick fewer files.');
    }
    const status = Map.groupBy(await readStatus(project), ({ path }) => path);
    const isMarked = (path: string, start: string) =>
      status.get(path)?.some(({ mark }) => mark.startsWith(start));
    const same = paths.find((path) => !status.has(path));
    if (same) throw new Error(`${same} has no changes any more.`);
    // Git would take it back in, instead of leaving it out.
    const kept = paths.find(
      (path) => isMarked(path, 'D') && existsSync(join(project, path))
    );
    if (kept) {
      throw new Error(
        `${kept} was taken out of git, but it is still in the folder. Commit that one in a terminal.`
      );
    }
    const fresh = paths.filter((path) => isMarked(path, NEW));
    try {
      if (fresh.length) await runChecked(project, 'add', '--', ...fresh);
      await runChecked(project, 'commit', '-m', message, '--', ...paths);
    } catch (error) {
      const undo = [NAMED, 'reset', '--quiet', '--', ...fresh];
      // What went wrong first is what you have to know.
      if (fresh.length) await runGit(project, ...undo).catch(() => '');
      throw error;
    }
    return { commit: await runGit(project, 'rev-parse', 'HEAD') };
  };

  const push = async (project: string) => {
    const branch = await findBranch(project);
    if (!branch) {
      throw new Error('Git is not on a branch here, so it can’t push.');
    }
    const read = (key: string) =>
      ask(project, 'config', '--get', `branch.${branch}.${key}`);
    const [saved, merge, remotes] = await Promise.all([
      read('remote'),
      read('merge'),
      listRemotes(project),
    ]);
    // A dot means that it follows another branch in this same folder.
    const own = saved === '.' ? '' : saved;
    const only = remotes.length === 1 ? remotes[0] : undefined;
    const remote = own || (remotes.includes('origin') ? 'origin' : only);
    if (!remote) {
      throw new Error(
        remotes.length
          ? 'This project has more than one remote. Choose one for this branch in a terminal first.'
          : 'This project has no remote.'
      );
    }
    const from = `refs/heads/${branch}`;
    const goal = own && merge;
    const options = goal ? [] : ['--set-upstream'];
    await runGit(
      project,
      'push',
      ...options,
      remote,
      `${from}:${goal || from}`
    );
    return { branch };
  };

  return { list, commit, push };
};
