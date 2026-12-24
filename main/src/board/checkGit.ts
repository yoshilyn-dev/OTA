import { statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';

import { isInside } from '../isInside';

import { toPlain } from './toPlain';

type Place = {
  /** Undefined when a command went to a folder that can't be told. */
  cwd: string | undefined;
  root: string;
  mayCommit?: boolean;
};

const LOOKS = [
  ...['annotate', 'blame', 'cat-file', 'check-attr', 'check-ignore', 'cherry'],
  ...['count-objects', 'describe', 'diff', 'diff-files', 'diff-index'],
  ...['diff-tree', 'for-each-ref', 'format-patch', 'grep', 'help', 'log'],
  ...['ls-files', 'ls-remote', 'ls-tree', 'merge-base', 'merge-tree'],
  ...['name-rev', 'patch-id', 'range-diff', 'reflog', 'rev-list', 'rev-parse'],
  ...['shortlog', 'show', 'show-branch', 'show-ref', 'status', 'var'],
  ...['verify-commit', 'version', 'whatchanged'],
];
const CHANGES = [
  ...['add', 'apply', 'archive', 'bundle', 'clone', 'fetch', 'init'],
  ...['interpret-trailers', 'merge-file', 'mv', 'notes', 'rm', 'update-index'],
];
/** What comes right after these has to be one of the words. */
const FIRST: Record<string, RegExp> = {
  stash: /^(list|show)$/,
  worktree: /^list$/,
  submodule: /^(status|summary|init|update)$/,
  remote: /^(-v|--verbose|show|get-url)$/,
  lfs: /^(ls-files|status|env)$/,
  bisect: /^(log|view)$/,
  'sparse-checkout': /^list$/,
};
const LISTS: Record<string, RegExp> = {
  config: /^(-l|--list|--get(-\w+)*)$/,
  branch:
    /^(-[alrv]+|--(show-current|list|all|remotes|contains|merged|no-merged|points-at|format.*|sort.*))$/,
  tag: /^(-[ln]\d*|--(list|contains|points-at|merged|sort.*))$/,
};
const BARE = ['branch', 'tag'];
const OPTIONS =
  /^(-p|-P|--(no-)?pager?|--paginate|--no-optional-locks|--literal-pathspecs|--version|--help)$/;
/** Other settings could be an alias, or turn off the checks of a commit. */
const SETTINGS =
  /^(color|diff|log|pager|advice|i18n|column)\.|^core\.(quotepath|pager|autocrlf|safecrlf|longpaths)=/i;
const ADD = /^(-[vnN]+|--(verbose|dry-run|intent-to-add))$/;
const COMMIT =
  /^(-[qsv]+|--(quiet|signoff|verbose|dry-run|(message|file)=.*))$/;
const COMMIT_VALUE = /^(-[qsv]*[mF]|--message|--file)$/;
const COMMIT_JOINED = /^-[qsv]*[mF]./;

const isFolder = (path: string) =>
  statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;

/** Undefined when git can do that, and else the part to refuse. */
export const checkGit = (
  words: string[],
  { cwd, root, mayCommit = false }: Place
): string | undefined => {
  let at = 1;
  let base = cwd;
  for (; words[at]?.startsWith('-'); at += 1) {
    const option = words[at] ?? '';
    const value = words[at + 1] ?? '';
    if (option !== '-C' && option !== '-c') {
      if (!OPTIONS.test(option)) return option;
      continue;
    }
    if (option === '-c' && !SETTINGS.test(value)) return `-c ${value}`;
    if (option === '-C') {
      const goal = toPlain(value);
      const isKnown = !/[$`~]/.test(goal) && (base || isAbsolute(goal));
      base = isKnown ? resolve(base ?? '', goal) : undefined;
    }
    at += 1;
  }
  const name = words[at];
  if (!name) return;
  const rest = words.slice(at + 1);
  const whole = [name, ...rest].join(' ');

  const isEverything = (word: string) => {
    if (/^(\*|:.*)$/.test(word)) return true;
    const path = toPlain(word);
    if (!base && !isAbsolute(path)) return /^\.*[\\/]?$/.test(path);
    return isInside(resolve(root), resolve(base ?? '', path));
  };
  /** Only files that are named one by one. */
  const isLoose = (word: string) => {
    const path = toPlain(word);
    if (isEverything(word) || /[*?$`]|\{\}/.test(word)) return true;
    if (!base && !isAbsolute(path)) return true;
    return isFolder(resolve(base ?? '', path));
  };
  const cut = rest.indexOf('--');
  const said = cut < 0 ? rest : rest.slice(0, cut);
  const named = cut < 0 ? [] : rest.slice(cut + 1);

  if (mayCommit && (name === 'add' || name === 'commit')) {
    const isCommit = name === 'commit';
    const files = [...named];
    for (let i = 0; i < said.length; i += 1) {
      const word = said[i] ?? '';
      if (isCommit && COMMIT_VALUE.test(word)) i += 1;
      else if (!word.startsWith('-')) files.push(word);
      else if (isCommit && COMMIT_JOINED.test(word)) continue;
      else if (!(isCommit ? COMMIT : ADD).test(word)) return whole;
    }
    const isUnnamed = !isCommit && !files.length;
    return isUnnamed || files.some(isLoose) ? whole : undefined;
  }
  if (name === 'reflog') {
    return /^(expire|delete)$/.test(said[0] ?? '') ? whole : undefined;
  }
  if (LOOKS.includes(name)) return;
  const has = (option: RegExp) => said.some((word) => option.test(word));
  if (name === 'restore') {
    const isListOnly =
      has(/^(--staged|-\w*S\w*)$/) && !has(/^(--worktree|-\w*W\w*)$/);
    if (isListOnly) return;
  }
  const first = FIRST[name];
  if (first) {
    const isBare = !rest.length && name === 'remote';
    return isBare || first.test(said[0] ?? '') ? undefined : name;
  }
  const list = LISTS[name];
  if (list) {
    const isRead =
      name === 'config' &&
      (rest.length === 1 || /^(get|list)$/.test(said[0] ?? ''));
    const isBare = !rest.length && BARE.includes(name);
    return isRead || isBare || has(list) ? undefined : name;
  }
  if (mayCommit) return whole;
  if (name === 'fetch') {
    // `main:main` would move a branch.
    const refs = said.filter((word) => !word.startsWith('-')).slice(1);
    if (refs.some((word) => word.includes(':'))) return whole;
  }
  if (CHANGES.includes(name)) return;
  // Taking back a few files of its own is fine.
  const files = name === 'restore' ? [...said, ...named] : named;
  const isOwn = files.length > 0 && !files.some(isEverything);
  const canUndo = name === 'restore' || (name === 'checkout' && cut >= 0);
  return canUndo && isOwn ? undefined : name;
};
