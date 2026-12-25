import { tmpdir } from 'node:os';
import { isAbsolute, resolve } from 'node:path';

import { isInside } from '../isInside';

import { checkGit } from './checkGit';
import { listInner } from './listInner';
import { listScripts } from './listScripts';
import { splitCommand } from './splitCommand';
import { toPlain } from './toPlain';

type Place = {
  cwd: string;
  root: string;
  copy: string;
  /** Only for whoever commits, after you said yes. */
  mayCommit?: boolean;
};

const EDITS = ['Edit', 'Write', 'NotebookEdit'];
const SHELLS = ['Bash', 'PowerShell', 'Monitor'];
const SPEAKS =
  /^([ef]?grep|rg|findstr|select-string|echo|printf|write-(host|output))$/;
const BEFORE =
  /^(\w+=.*|env|time|timeout|nice|stdbuf|command|exec|nohup|sudo|xargs|npx|cross-env|\.|if|then|else|elif|while|until|do|!|\{)$/;
const BEFORE_VALUE = /^-[usIdgC]$/;
const BEFORE_OPTION = /^(-.*|\d[\d.]*[smhd]?)$/;
const CHANGES =
  /^(cp|mv|copy|move|ren|rename-item|tee|out-file|(copy|move)-item|(set|add|clear)-content)$/;
const COPIES = /^(cp|copy|copy-item|cpi)$/;
const DELETES = /^(rm|remove-item|ri|del|erase|rd|rmdir)$/;
const SCRIPTS = /^(ba|z)?sh$/;
const GO = ['cd', 'pushd', 'set-location', 'sl'];
const GIT_SETTING = /^GIT_(CONFIG|DIR|WORK_TREE|INDEX|EXEC)\w*=/i;
const CLIMBS = /^(?:[^\s:]*[\\/])?\.\.(?:[\\/]|$)/;
/** Both would empty the real packages behind the link in the copy. */
const CLEAN_INSTALL =
  /^(ci|cit|ic|clean-install|install-clean|install-ci-test)$/;
const NPM_VALUE = /^(--prefix|-C|-w|--workspace)$/;
/** Your routes and limits. An agent that could change them has none. */
const SETUP = /(^|[\\/])\.claude[\\/]+office\.json$/i;
const SETUP_NAME =
  /(^|[^\w\-./\\]|\.claude[\\/]+)(\.[\\/]+)*office\.json(?![\w.-])/i;
const SETUP_INSIDE = /(^|[\\/])office\.json$|^(\.[\\/])*\*/i;
const SETUP_FOLDER = /(^|[\\/=])\.claude[\\/]*(\w*\*.*)?$/i;
const READS =
  /^(cat|bat|head|tail|less|more|ls|dir|stat|wc|diff|cmp|jq|cut|sort|for|vitest|test|\[+|file|find|sed|awk|cd|type|gc|gci|\w+sum|(get|resolve|test)-[a-z]+)$/;
const READS_IN_GIT = /^(diff|log|show|status|blame|grep|ls-files|add|commit)$/;
const WRITES_TOO = /^(-[a-z]*i|--in-place|-(delete|exec|execdir|ok|okdir)$)/i;
const NOT_SETUP =
  'Only the user changes the routes and limits, in Setup. Go on without it.';
const ALL_PACKAGES = /(^|[\\/,])node_modules[\\/]+\**(,|$)/;

const namesRoot = (command: string, { root, copy }: Place) => {
  const [text, own, allowed] = [command, root, copy].map(toPlain);
  if (!text || !own || !allowed) return false;
  for (let at = text.indexOf(own); at >= 0; at = text.indexOf(own, at + 1)) {
    const rest = text.slice(at);
    const isWhole = !/^[\w-]/.test(rest.slice(own.length));
    const isCopy =
      rest.startsWith(allowed) && !/^[\w-]/.test(rest.slice(allowed.length));
    if (isWhole && !isCopy) return true;
  }
  return false;
};

/** `$x = git push` in PowerShell. */
const ASSIGNS = /^\$[\w:.]+\s*\+?=/;

const readWords = (said: string[]) => {
  const [first = '', second = ''] = said;
  const isApart = /^\$[\w:.]+$/.test(first) && /^\+?=/.test(second);
  const joined = isApart ? [first + second, ...said.slice(2)] : said;
  const value = joined[0]?.replace(ASSIGNS, '');
  const all = [...(value ? [value] : []), ...joined.slice(1)];
  const options: string[] = [];
  let at = 0;
  for (; at < all.length; at += 1) {
    const word = all[at] ?? '';
    if (BEFORE.test(word)) continue;
    if (!at || !BEFORE_OPTION.test(word)) break;
    options.push(word);
    if (!BEFORE_VALUE.test(word)) continue;
    at += 1;
    options.push(all[at] ?? '');
  }
  const words = all.slice(at);
  const name = words[0]
    ?.split(/[\\/]/)
    .at(-1)
    ?.replace(/\.(exe|cmd)$/i, '');
  return { name: name?.toLowerCase() ?? '', words, options };
};

const changesSetup = (
  name: string,
  words: string[],
  writes: string[],
  cwd = ''
): boolean => {
  const isNamed = (word: string) => SETUP_NAME.test(word);
  if (writes.some(isNamed)) return true;
  const isGit = name === 'git';
  const isUndo = isGit && words.some((w) => /^(checkout|restore)$/.test(w));
  const isMoved = CHANGES.test(name) || DELETES.test(name) || isUndo;
  const isInside = /[\\/]\.claude$/i.test(cwd);
  if (isMoved && isInside && words.some((w) => SETUP_INSIDE.test(w))) {
    return true;
  }
  const isCopied =
    COPIES.test(name) && !words.some((word) => /^-+(t|d)/i.test(word));
  if (isCopied) {
    // Looking at what you copy from is fine.
    const [, , ...targets] = words.filter((word) => !word.startsWith('-'));
    return changesSetup('mv', targets, []);
  }
  if (isMoved && words.some((word) => SETUP_FOLDER.test(word))) return true;
  if (!words.some(isNamed)) return false;
  if (isGit) return !words.some((word) => READS_IN_GIT.test(word)) || isUndo;
  const isRead = READS.test(name) || SPEAKS.test(name);
  const isSaved = name === 'sort' && words.some((w) => /^--?\w*o/.test(w));
  return !isRead || isSaved || words.slice(1).some((w) => WRITES_TOO.test(w));
};

const checkCommand = (
  command: string,
  place: Place,
  mark?: string
): string | undefined => {
  const { root, copy } = place;
  const hasCopy = copy !== root;
  const outside = `Commands may only use your own copy, ${copy}. To look at a file outside it, use the Read tool.`;
  if (hasCopy && namesRoot(command, place)) return outside;

  for (const { name, text } of listScripts(command)) {
    if (!SCRIPTS.test(name) && SETUP_NAME.test(text)) return NOT_SETUP;
    const reason = SCRIPTS.test(name) && checkCommand(text, place, mark);
    if (reason) return reason;
  }

  const folders: (string | undefined)[] = [place.cwd];
  for (const part of splitCommand(command, mark)) {
    const { words: all, writes, depth } = part;
    while (folders.length <= depth) folders.push(folders.at(-1));
    folders.length = depth + 1;
    const { name, words, options } = readWords(all);
    const cwd = folders[depth];
    if (changesSetup(name, words, writes, cwd)) return NOT_SETUP;
    const isShell = /^(cmd|(ba|z)?sh)$/.test(name);
    const innerMark = /^p/.test(name) ? '`' : isShell ? undefined : mark;
    const innerPlace = { ...place, cwd: cwd ?? copy };
    for (const inner of listInner(name, words)) {
      const reason = checkCommand(inner, innerPlace, innerMark);
      if (reason) return reason;
    }

    const isGit = name === 'git';
    if (isGit && all.some((word) => GIT_SETTING.test(word))) {
      return 'Leave the settings of git as they are. Go on without that.';
    }
    const isPiped = isGit && place.mayCommit && all.includes('xargs');
    if (isPiped && words.some((word) => /^(add|commit)$/.test(word))) {
      return 'Name the files of this ticket yourself, one by one, instead of using `xargs`.';
    }
    const git =
      isGit && checkGit(words, { cwd, root: copy, mayCommit: place.mayCommit });
    if (git && place.mayCommit) {
      return `Not with \`git ${git}\`. Stage only the files of this ticket, each by its name, make one new commit, and never push. If that can’t work, hand it over as not done and say why.`;
    }
    if (git) {
      return `Leave \`git ${git}\` to the app: it commits and merges when the user says so. Go on without it.`;
    }
    const [action = '', value] = words
      .slice(1)
      .filter((word, i) => !/^-/.test(word) && !NPM_VALUE.test(words[i] ?? ''));
    const isVersion = action === 'version' && !!value;
    if (name === 'npm' && isVersion && !/no-git-tag/.test(command)) {
      return 'Leave `npm version` to the user: it commits.';
    }
    const empties = name === 'npm' && CLEAN_INSTALL.test(action);
    const deletes = DELETES.test(name);
    if (
      hasCopy &&
      (empties || (deletes && words.some((w) => ALL_PACKAGES.test(w))))
    ) {
      return 'That would empty the packages of the user’s own folder, which are linked into your copy. Use `npm install` instead.';
    }
    const climbs = [...options, ...(SPEAKS.test(name) ? writes : words)]
      .flatMap((word) => [word, word.slice(word.indexOf('=') + 1)])
      .filter((word) => CLIMBS.test(word));
    if (hasCopy && cwd && isInside(cwd, copy)) {
      const paths = climbs.map((path) => resolve(cwd, path));
      const isOut = (path: string) =>
        !isInside(path, copy) && !isInside(path, tmpdir());
      if (paths.some(isOut)) return outside;
    }
    if (!GO.includes(name)) continue;
    const goal = toPlain(words.at(-1) ?? '');
    const isKnown = words.length > 1 && !/[$`~]|^-$/.test(goal);
    folders[depth] =
      isKnown && (cwd || isAbsolute(goal))
        ? resolve(cwd ?? '', goal)
        : undefined;
  }
};

/** Prevents accidents only: it can't see through every command. */
export const checkAction = (
  tool: string,
  input: Record<string, unknown>,
  place: Place
): string | undefined => {
  const { cwd, root, copy } = place;
  if (SHELLS.includes(tool)) {
    const mark = tool === 'PowerShell' ? '`' : undefined;
    return checkCommand(String(input.command ?? ''), place, mark);
  }
  if (!EDITS.includes(tool)) return;
  const path = resolve(cwd, String(input.file_path ?? input.notebook_path));
  if (SETUP.test(path)) return NOT_SETUP;
  if (copy === root) return;
  if (isInside(path, copy) || isInside(path, tmpdir())) return;
  return `You may only change files in your own copy, ${copy}.`;
};
