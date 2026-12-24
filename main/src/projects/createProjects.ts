import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

import { z } from 'zod';

import { createStore } from '../createStore';
import { isInside } from '../isInside';

import { readGit } from './readGit';

import type {
  ChatSummarySchema,
  ProjectDetailSchema,
  ProjectSchema,
} from '~shared/contract';

const savedSchema = z.object({
  added: z.array(z.object({ path: z.string(), at: z.number() })),
  hidden: z.array(z.string()),
  trusted: z.array(z.string()),
});

const MOST_ENTRIES = 60;
const BORING = new Set(['.git', 'node_modules']);

/** Windows treats `D:\Shop` and `d:\shop` as the same folder. */
const toKey = (path: string) => resolve(path).toLowerCase();

const NO_GIT = { branch: null, changed: null };

const nameOf = (path: string) => basename(path) || path;

type Props = {
  file: string;
  listChats: () => Promise<ChatSummarySchema[]>;
  readTrusted: () => Promise<string[]>;
  appData: string;
};

export const createProjects = (props: Props) => {
  const { file, listChats, readTrusted, appData } = props;
  const store = createStore(file, savedSchema, {
    added: [],
    hidden: [],
    trusted: [],
  });

  const readTrust = async () => {
    const [{ trusted }, known] = await Promise.all([
      store.read(),
      readTrusted(),
    ]);
    const all = [...trusted, ...known];
    return (path: string) => all.some((folder) => isInside(path, folder));
  };

  const describe = async (
    path: string,
    lastUsed: number | null,
    trusted: boolean
  ): Promise<ProjectSchema> => ({
    path,
    name: nameOf(path),
    lastUsed,
    trusted,
    ...(trusted ? await readGit(path) : NO_GIT),
  });

  const findLastUse = async () => {
    const used = new Map<string, { path: string; at: number }>();
    for (const { project, lastUsed } of await listChats()) {
      const known = used.get(toKey(project));
      if (!known || known.at < lastUsed) {
        used.set(toKey(project), { path: project, at: lastUsed });
      }
    }
    return used;
  };

  const list = async (): Promise<ProjectSchema[]> => {
    const [{ added, hidden }, used, hasTrust] = await Promise.all([
      store.read(),
      findLastUse(),
      readTrust(),
    ]);
    const all = new Map([...used].filter(([key]) => !isInside(key, appData)));
    for (const { path, at } of added) {
      const known = used.get(toKey(path));
      all.set(toKey(path), { path, at: Math.max(at, known?.at ?? 0) });
    }
    const gone = new Set(hidden);
    const shown = [...all]
      .filter(([key, { path }]) => !gone.has(key) && existsSync(path))
      .sort(([, a], [, b]) => b.at - a.at);
    return Promise.all(
      shown.map(([key, { path }]) =>
        describe(path, used.get(key)?.at ?? null, hasTrust(path))
      )
    );
  };

  const add = async (path: string): Promise<ProjectSchema> => {
    const key = toKey(path);
    await store.change(({ added, hidden, ...rest }) => ({
      ...rest,
      added: [
        ...added.filter((each) => toKey(each.path) !== key),
        { path, at: Date.now() },
      ],
      hidden: hidden.filter((each) => each !== key),
    }));
    const [used, hasTrust] = await Promise.all([findLastUse(), readTrust()]);
    return describe(path, used.get(key)?.at ?? null, hasTrust(path));
  };

  const remove = (path: string) =>
    store.change(({ added, hidden, ...rest }) => ({
      ...rest,
      added: added.filter((each) => toKey(each.path) !== toKey(path)),
      hidden: [...new Set([...hidden, toKey(path)])],
    }));

  const trust = (path: string) =>
    store.change((saved) => ({
      ...saved,
      trusted: [...new Set([...saved.trusted, toKey(path)])],
    }));

  const check = async (path: string) => {
    if (!existsSync(path)) {
      throw new Error(`The folder ${path} is no longer there.`);
    }
    const hasTrust = await readTrust();
    if (hasTrust(path)) return;
    throw new Error(
      `Open ${nameOf(path)} in Projects first, and say you trust it.`
    );
  };

  const detail = async (path: string): Promise<ProjectDetailSchema> => {
    const [hasTrust, used, files] = await Promise.all([
      readTrust(),
      findLastUse(),
      readdir(path, { withFileTypes: true }).catch(() => {
        throw new Error('This folder could not be opened. Was it moved?');
      }),
    ]);
    const shown = files.filter(({ name }) => !BORING.has(name));
    const folders = shown.filter((file) => file.isDirectory());
    const rest = shown.filter((file) => !file.isDirectory());
    const lastUsed = used.get(toKey(path))?.at ?? null;
    return {
      ...(await describe(path, lastUsed, hasTrust(path))),
      entries: [
        ...folders.map(({ name }) => `${name}/`),
        ...rest.map(({ name }) => name),
      ].slice(0, MOST_ENTRIES),
    };
  };

  return { list, add, remove, trust, check, detail };
};
