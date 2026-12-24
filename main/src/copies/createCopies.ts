import { createHash, randomUUID } from 'node:crypto';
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
const BROUGHT = 'office-brought.json';
const CLASHES = 'office-clashes.json';
const findList = async (copy: string, name: string) =>
  resolve(copy, await runGit(copy, 'rev-parse', '--git-dir'), name);
const readList = async <T = string>(copy: string, name: string): Promise<T[]> =>
  JSON.parse(
    await readFile(await findList(copy, name), 'utf8').catch(() => '[]')
  );
const writeList = async (copy: string, name: string, list: unknown[]) =>
  writeFile(await findList(copy, name), JSON.stringify(list));

const toHash = async (file: string) =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');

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

type Brought = { path: string; was: string; isIgnored: boolean };

const readOwn = async (copy: string) => {
  const brought = await readList<Brought>(copy, BROUGHT);
  const isEdited = async ({ path, was }: Brought) =>
    (await toHash(join(copy, path)).catch(() => was)) !== was;
  const answers = await Promise.all(brought.map(isEdited));
  const changed = brought.filter((_, i) => answers[i]);
  const edited = new Set(changed.map(({ path }) => path));
  // An agent shared these: git ignored them in its copy, and no longer does.
  const unsure = changed.filter(({ isIgnored }) => isIgnored);
  const paths = unsure.map(({ path }) => path);
  const ignored = new Set(await findIgnored(copy, paths));
  const theirs = new Set(paths.filter((path) => !ignored.has(path)));
  const own = (await readList(copy, OWN)).filter((path) => !theirs.has(path));
  return { own, edited };
};

const takeWork = async (root: string, copy: string, ...options: string[]) => {
  const { own, edited } = await readOwn(copy);
  const head = await runGit(root, 'rev-parse', 'HEAD');
  const merging = ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD'];
  const last = await runGit(copy, ...merging).catch(() => 'HEAD');
  const start = await runGit(copy, 'merge-base', last, head);
  await feedPaths(copy, own, ['reset', '--quiet', start]);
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
  const places = [...rules, ...fresh]
    .filter((path) => /(^|\/)\.gitignore$/.test(path))
    .map((path) => path.slice(0, -'.gitignore'.length));
  const isTheirs = (path: string) =>
    places.some((place) => path.startsWith(place));
  const unsure = [...fresh, ...added].filter((path) => !isTheirs(path));
  const ignored = new Set(await findIgnored(root, unsure));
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
  return { start, own, edited };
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

  const lines = new Map<string, Promise<unknown>>();
  const wait = <T>(line: string, work: () => Promise<T>) => {
    const next = (lines.get(line) ?? Promise.resolve()).then(work);
    lines.set(
      line,
      next.catch(() => undefined)
    );
    return next;
  };
  let asked: Promise<unknown> = Promise.resolve();
  const inTurn =
    <P extends [string, number, ...unknown[]], T>(
      work: (...props: P) => Promise<T>,
      toLines: (request: number) => unknown[]
    ) =>
    (...props: P) => {
      const find = ['--path-format=absolute', '--git-common-dir'];
      const git = asked.then(() => runGit(props[0], 'rev-parse', ...find));
      asked = git.catch(() => undefined);
      return git.then((key) =>
        toLines(props[1]).reduceRight<() => Promise<T>>(
          (next, line) => () => wait(`${key} ${line}`, next),
          () => work(...props)
        )()
      );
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
    const brought: Brought[] = [];
    // Installing everything again would take minutes for each request.
    for (const path of await listIgnored(root)) {
      const there = join(copy, path);
      if (!path.endsWith(PACKAGES) || !existsSync(dirname(there))) continue;
      await symlink(join(root, path), there, 'junction');
      own.push(path.slice(0, -1));
    }
    for (const path of bring) {
      const [from, to] = [join(project, path), join(folder, path)];
      // What git knows is in the copy already.
      if (!existsSync(from) || existsSync(to)) continue;
      await cp(from, to);
      const name = relative(copy, to).replaceAll('\\', '/');
      own.push(name);
      const isIgnored = (await findIgnored(copy, [name])).length > 0;
      brought.push({ path: name, was: await toHash(to), isIgnored });
    }
    await mkdir(folder, { recursive: true });
    await writeList(copy, BROUGHT, brought);
    await writeList(copy, OWN, own);
    return { root, copy, folder };
  };

  const listChanges = async (project: string, request: number) => {
    const { root, copy } = await find(project, request);
    if (!(await isWhole(copy))) return [];
    const { start } = await takeWork(root, copy, '--intent-to-add');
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
    const { own, edited } = await takeWork(root, copy);
    const head = await runGit(root, 'rev-parse', 'HEAD');
    const tree = ['ls-tree', '-rz', '--name-only', head];
    const inGit = new Set(await listPaths(root, ...tree));
    // You share these by now, so what an agent changed in them is work too.
    const known = [...new Set([...own, ...edited])].filter((p) => inGit.has(p));
    const same = known.filter((path) => !edited.has(path));
    const changed = known.filter((path) => edited.has(path));
    await feedPaths(copy, same, ['checkout', '--quiet', head]);
    await feedPaths(copy, changed, ['add', '--force']);
    const hasChanges = async () =>
      !!(await runGit(copy, 'diff', '--cached', '--name-only'));
    const isMerging = existsSync(
      resolve(copy, await runGit(copy, 'rev-parse', '--git-path', 'MERGE_HEAD'))
    );
    if (isMerging || (await hasChanges())) {
      // Only on the way to the one commit below, which does run your hooks.
      await runGit(copy, 'commit', ...QUICK, '-m', message);
    }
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
      const only = ['--quiet', '--ff-only', '--no-overwrite-ignore'];
      await runGit(root, 'merge', ...only, toBranch(request));
    } catch (error) {
      const files = String(error)
        .match(/^\t.+$/gm)
        ?.map((line) => line.trim());
      if (!files) throw error;
      throw new Error(
        `Merging would replace your own ${files.join(', ')}. Commit or move what is yours, then merge again.`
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
    // A slow commit hook may only hold up its own request and other merges.
    reserve: inTurn(reserve, () => ['copies']),
    open: inTurn(open, (request) => [request, 'copies']),
    remove: inTurn(remove, (request) => [request, 'copies']),
    listChanges: inTurn(listChanges, (request) => [request]),
    merge: inTurn(merge, (request) => ['merges', request]),
    listLeftOut,
  };
};
