import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  cp,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { feedGit, runGit } from '../runGit';

import { readPatches } from './readPatches';

const FOLDER = '.claude/worktrees';
const PACKAGES = 'node_modules/';
const GONE = 'office-gone-';
const QUICK = ['--quiet', '--no-verify', '--no-gpg-sign'];
const MARKS = /^(<{7}|>{7}) /m;
const toBranch = (request: number) => `office/${request}`;

const readRoot = async (project: string) =>
  resolve(await runGit(project, 'rev-parse', '--show-toplevel'));
const toCopy = (root: string, request: number) =>
  join(root, FOLDER, `office-${request}`);

const listIgnored = async (folder: string) => {
  const list = await runGit(
    folder,
    ...['-c', 'core.quotePath=false', 'ls-files', '--others', '--ignored'],
    ...['--exclude-standard', '--directory']
  );
  return list.split('\n').filter(Boolean);
};

/** Without its `.git` file, git would change your own files instead. */
const isWhole = async (copy: string) => {
  if (!existsSync(join(copy, '.git'))) return false;
  const top = await runGit(copy, 'rev-parse', '--show-toplevel');
  return resolve(top).toLowerCase() === resolve(copy).toLowerCase();
};

const OWN = 'office.json';
const CLASHES = 'office-clashes.json';
const findList = async (copy: string, name: string) =>
  resolve(copy, await runGit(copy, 'rev-parse', '--git-dir'), name);
const readList = async (copy: string, name: string): Promise<string[]> =>
  JSON.parse(
    await readFile(await findList(copy, name), 'utf8').catch(() => '[]')
  );
const writeList = async (copy: string, name: string, paths: string[]) =>
  writeFile(await findList(copy, name), JSON.stringify(paths));

const listPaths = async (folder: string, ...args: string[]) =>
  (await runGit(folder, ...args)).split('\0').filter(Boolean);

const feedPaths = async (folder: string, paths: string[], args: string[]) => {
  if (!paths.length) return;
  const read = ['--pathspec-from-file=-', '--pathspec-file-nul'];
  const all = ['--literal-pathspecs', ...args, ...read];
  await feedGit(folder, paths.join('\0'), ...all);
};
const FORGET = ['rm', '-r', '--cached', '--force', '--quiet'];

const findIgnored = async (folder: string, paths: string[]) => {
  if (!paths.length) return [];
  const ask = ['check-ignore', '-z', '--no-index', '--stdin'];
  const list = await feedGit(folder, paths.join('\0'), ...ask).catch(
    (error) => {
      if (error.code === 1) return '';
      throw error;
    }
  );
  return list.split('\0').filter(Boolean);
};

const takeWork = async (root: string, copy: string, ...options: string[]) => {
  const own = await readList(copy, OWN);
  await feedPaths(copy, own, [...FORGET, '--ignore-unmatch']);
  const head = await runGit(root, 'rev-parse', 'HEAD');
  const start = await runGit(copy, 'merge-base', 'HEAD', head);
  const diff = ['diff', '--name-only', '-z', '--no-renames'];
  const [fresh, added, notYours, rules] = await Promise.all([
    listPaths(
      copy,
      ...['ls-files', '-z', '--others', '--exclude-standard', '--', '.'],
      ...own.map((path) => `:(exclude,literal)${path}`)
    ),
    listPaths(copy, ...diff, '--diff-filter=A', start),
    listPaths(copy, ...diff, '--diff-filter=A', head),
    listPaths(copy, ...diff, start, '--', ':(glob)**/.gitignore'),
  ]);
  // An agent that changes what is ignored wants those files to be in there.
  const isTheirs = [...rules, ...fresh].some((path) =>
    /(^|\/)\.gitignore$/.test(path)
  );
  const ignored = new Set(
    isTheirs ? [] : await findIgnored(root, [...fresh, ...added])
  );
  const out = notYours.filter((path) => added.includes(path));
  await feedPaths(
    copy,
    out.filter((path) => ignored.has(path)),
    FORGET
  );
  await feedPaths(
    copy,
    fresh.filter((path) => !ignored.has(path)),
    ['add', ...options]
  );
  return start;
};

const hideCopies = async (root: string) => {
  const path = await runGit(root, 'rev-parse', '--git-path', 'info/exclude');
  const file = resolve(root, path);
  const text = await readFile(file, 'utf8').catch(() => '');
  const line = `/${FOLDER}/`;
  if (text.split(/\r?\n/).includes(line)) return;
  await mkdir(dirname(file), { recursive: true });
  const gap = text && !text.endsWith('\n') ? '\n' : '';
  await writeFile(file, `${text}${gap}${line}\n`);
};

export const createCopies = () => {
  const canCopy = async (project: string) => {
    try {
      await runGit(project, 'rev-parse', '--verify', 'HEAD');
      return true;
    } catch {
      return false;
    }
  };

  const find = async (project: string, request: number) => {
    const root = await readRoot(project);
    const inside = await runGit(project, 'rev-parse', '--show-prefix');
    const copy = toCopy(root, request);
    return { root, copy, folder: resolve(copy, inside) };
  };

  const findLast = async (project: string) => {
    const format = '--format=%(refname:lstrip=3)';
    const names = await runGit(
      project,
      ...['for-each-ref', format, 'refs/heads/office/']
    );
    return Math.max(0, ...names.split('\n').map((name) => Number(name) || 0));
  };

  let last: Promise<unknown> = Promise.resolve();
  /** Two agents can start at the same moment, and need the same copy. */
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work);
    last = next.catch(() => undefined);
    return next;
  };

  const reserve = async (project: string, atLeast: number) => {
    const request = Math.max(atLeast, (await findLast(project)) + 1);
    await runGit(project, 'branch', '--no-track', toBranch(request), 'HEAD');
    return request;
  };

  /** Renamed first: if a program still uses it, that fails before any loss. */
  const clear = async (root: string, copy: string) => {
    const all = join(root, FOLDER);
    for (let tries = 5; existsSync(copy); tries -= 1) {
      try {
        await rename(copy, join(all, GONE + randomUUID()));
      } catch {
        if (!tries) {
          throw new Error(
            `A program still uses files in ${copy}. Close it, then try again.`
          );
        }
        await sleep(300);
      }
    }
    // Git would follow the links and empty your real `node_modules`.
    await runGit(root, 'worktree', 'remove', '--force', copy).catch(() => '');
    const names = await readdir(all).catch(() => []);
    for (const name of names.filter((each) => each.startsWith(GONE))) {
      const options = { recursive: true, force: true, maxRetries: 3 };
      // What cannot be deleted now is deleted the next time.
      await rm(join(all, name), options).catch(() => undefined);
    }
  };

  const open = async (project: string, request: number, bring: string[]) => {
    const { root, copy, folder } = await find(project, request);
    // Without the list, the app was closed before the copy was finished.
    const isDone =
      (await isWhole(copy)) && existsSync(await findList(copy, OWN));
    if (isDone) return { root, copy, folder };
    await hideCopies(root);
    await clear(root, copy);
    const branch = toBranch(request);
    const newest = ['rev-list', '-1', branch, '--not', 'HEAD'];
    const hasWork = await runGit(root, ...newest).catch(() => '');
    const from = hasWork ? [copy, branch] : ['-B', branch, copy];
    await runGit(root, 'worktree', 'add', '--quiet', '--force', ...from);
    const own: string[] = [];
    // Installing everything again would take minutes for each request.
    for (const path of await listIgnored(root)) {
      const there = join(copy, path);
      if (!path.endsWith(PACKAGES) || !existsSync(dirname(there))) continue;
      await symlink(join(root, path), there, 'junction');
      own.push(path.slice(0, -1));
    }
    for (const path of bring) {
      const [from, to] = [join(project, path), join(folder, path)];
      if (!existsSync(from)) continue;
      await cp(from, to, { errorOnExist: false });
      own.push(relative(copy, to).replaceAll('\\', '/'));
    }
    await mkdir(folder, { recursive: true });
    await writeList(copy, OWN, own);
    return { root, copy, folder };
  };

  const listChanges = async (project: string, request: number) => {
    const { root, copy } = await find(project, request);
    if (!(await isWhole(copy))) return [];
    const start = await takeWork(root, copy, '--intent-to-add');
    const diff = await runGit(
      copy,
      ...['-c', 'core.quotePath=false', 'diff', start],
      ...['--no-renames', '--no-color', '--no-ext-diff']
    );
    return readPatches(diff);
  };

  const remove = async (project: string, request: number) => {
    const { root, copy } = await find(project, request);
    await clear(root, copy);
    await runGit(root, 'branch', '-D', toBranch(request)).catch(() => '');
  };

  const listClashes = (copy: string) =>
    listPaths(copy, 'diff', '--name-only', '-z', '--diff-filter=U');

  const merge = async (project: string, request: number, message: string) => {
    const { root, copy } = await find(project, request);
    if (!(await isWhole(copy))) {
      throw new Error(
        'The separate copy with this work is gone. Throw the ticket away and ask for it again.'
      );
    }
    const unsolved: string[] = [];
    // After `git add`, git no longer says which files clashed.
    const before = await readList(copy, CLASHES);
    for (const path of new Set([...before, ...(await listClashes(copy))])) {
      const text = await readFile(join(copy, path), 'utf8').catch(() => '');
      if (MARKS.test(text)) unsolved.push(path);
    }
    if (unsolved.length) return { conflicts: unsolved };

    await runGit(copy, 'add', '--update');
    await takeWork(root, copy);
    const hasChanges = async () =>
      !!(await runGit(copy, 'diff', '--cached', '--name-only'));
    const isMerging = existsSync(
      resolve(copy, await runGit(copy, 'rev-parse', '--git-path', 'MERGE_HEAD'))
    );
    if (isMerging || (await hasChanges())) {
      // Only on the way to the one commit below, which does run your hooks.
      await runGit(copy, 'commit', ...QUICK, '-m', message);
    }
    const head = await runGit(root, 'rev-parse', 'HEAD');
    try {
      await runGit(copy, 'merge', ...QUICK, '--no-edit', '--ff', head);
    } catch (error) {
      const conflicts = await listClashes(copy);
      if (!conflicts.length) throw error;
      await writeList(copy, CLASHES, conflicts);
      return { conflicts };
    }
    await runGit(copy, 'reset', '--quiet', '--soft', head);
    if (await hasChanges()) {
      await runGit(copy, 'commit', '--quiet', '-m', message);
    }
    try {
      await runGit(root, 'merge', '--quiet', '--ff-only', toBranch(request));
    } catch (error) {
      const files = String(error)
        .match(/^\t.+$/gm)
        ?.map((line) => line.trim());
      if (!files) throw error;
      throw new Error(
        `You changed ${files.join(', ')} yourself and did not commit that yet. Commit or undo it, then merge again.`
      );
    }
    return { conflicts: [] };
  };

  const listLeftOut = async (project: string) => {
    const all = await listIgnored(project).catch(() => []);
    return all.filter((path) => !/(\/|\.log)$/.test(path));
  };

  return {
    canCopy,
    reserve: (...props: Parameters<typeof reserve>) =>
      inTurn(() => reserve(...props)),
    open: (...props: Parameters<typeof open>) => inTurn(() => open(...props)),
    listChanges,
    merge,
    remove: (...props: Parameters<typeof remove>) =>
      inTurn(() => remove(...props)),
    listLeftOut,
  };
};
