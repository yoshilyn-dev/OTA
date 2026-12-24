import { tmpdir } from 'node:os';
import { isAbsolute, resolve } from 'node:path';

import { isInside } from '../isInside';

import { checkGit } from './checkGit';
import { splitCommand } from './splitCommand';

type Place = {
  cwd: string;
  root: string;
  copy: string;
};

const EDITS = ['Edit', 'Write', 'NotebookEdit'];
const SHELLS = ['Bash', 'PowerShell'];
const SHELL = /^(ba|z)?sh$|^(powershell|pwsh|cmd)$/;
const SPEAKS =
  /^([ef]?grep|rg|findstr|select-string|echo|printf|write-(host|output))$/;
const BEFORE =
  /^(\w+=.*|env|time|timeout|nice|stdbuf|command|exec|nohup|sudo|xargs|if|then|else|elif|while|until|do|!|\{)$/;
const BEFORE_VALUE = /^-[usIdgC]$/;
const BEFORE_OPTION = /^(-.*|\d[\d.]*[smhd]?)$/;
const DELETES = /^(rm|remove-item|ri|del|erase|rd|rmdir)$/;
const GO = ['cd', 'pushd', 'set-location', 'sl'];
const CLIMBS = /^(?:[^\s:]*[\\/])?\.\.(?:[\\/]|$)/;
/** Both would empty the real packages behind the link in the copy. */
const CLEAN_INSTALL =
  /^(ci|cit|ic|clean-install|install-clean|install-ci-test)$/;
const NPM_VALUE = /^(--prefix|-C|-w|--workspace)$/;
const ALL_PACKAGES = /(^|[\\/,])node_modules[\\/]+\**(,|$)/;

const toPlain = (text: string) =>
  text
    .replace(/\\+/g, '/')
    .replace(/(^|[\s"'=(])\/([a-z])\//gi, '$1$2:/')
    .toLowerCase();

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

const readWords = (all: string[]) => {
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

const checkCommand = (
  command: string,
  place: Place,
  mark?: string
): string | undefined => {
  const { root, copy } = place;
  const hasCopy = copy !== root;
  const outside = `Commands may only use your own copy, ${copy}. To look at a file outside it, use the Read tool.`;
  if (hasCopy && namesRoot(command, place)) return outside;

  const folders: (string | undefined)[] = [place.cwd];
  for (const part of splitCommand(command, mark)) {
    const { words: all, writes, depth } = part;
    while (folders.length <= depth) folders.push(folders.at(-1));
    folders.length = depth + 1;
    const { name, words, options } = readWords(all);
    const inner = SHELL.test(name) && words.length > 2 && words.at(-1);
    const cwd = folders[depth];
    const innerMark = /^p/.test(name) ? '`' : undefined;
    const innerPlace = { ...place, cwd: cwd ?? copy };
    const reason = inner && checkCommand(inner, innerPlace, innerMark);
    if (reason) return reason;

    const git = name === 'git' && checkGit(words);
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
    if (!hasCopy) continue;

    const empties = name === 'npm' && CLEAN_INSTALL.test(action);
    const deletes = DELETES.test(name);
    if (empties || (deletes && words.some((w) => ALL_PACKAGES.test(w)))) {
      return 'That would empty the packages of the user’s own folder, which are linked into your copy. Use `npm install` instead.';
    }
    const climbs = [...options, ...(SPEAKS.test(name) ? writes : words)]
      .flatMap((word) => [word, word.slice(word.indexOf('=') + 1)])
      .filter((word) => CLIMBS.test(word));
    if (cwd && isInside(cwd, copy)) {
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
  if (!EDITS.includes(tool) || copy === root) return;
  const path = resolve(cwd, String(input.file_path ?? input.notebook_path));
  if (isInside(path, copy) || isInside(path, tmpdir())) return;
  return `You may only change files in your own copy, ${copy}.`;
};
