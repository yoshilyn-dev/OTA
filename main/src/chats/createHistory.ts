import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

import {
  getSessionInfo,
  getSessionMessages,
  listSessions,
  type SDKSessionInfo,
} from '@anthropic-ai/claude-agent-sdk';

import { CLAUDE_FOLDER } from '../claude/claudeFolder';
import { isInside } from '../isInside';

import { addOthers } from './addOthers';
import { findUntold } from './findUntold';
import { pickFolder } from './pickFolder';
import { readElsewhere } from './readElsewhere';
import { readLines } from './readLines';
import { readMessages } from './readMessages';
import { readSpoken } from './readSpoken';
import { toMessages } from './toMessages';

import type {
  ChatState,
  ChatSummarySchema,
  SpokenSchema,
} from '~shared/contract';

const LONGEST_FIRST = 300;
const SAVED_CHATS = join(CLAUDE_FOLDER, 'projects');
const TICKET_COPY = /[\\/]\.claude[\\/]worktrees[\\/]office-\d+/i;

const titleOf = ({ summary, firstPrompt }: SDKSessionInfo) =>
  (summary || firstPrompt || 'Untitled chat').replace(/\s+/g, ' ').trim();

export const createHistory = () => {
  const list = async (): Promise<ChatSummarySchema[]> => {
    const sessions = await listSessions();
    // Windows saves one folder with and without capitals. Keep one spelling.
    const spelling = new Map<string, string>();
    return sessions.flatMap((session) => {
      const { sessionId, customTitle, createdAt, lastModified } = session;
      // Claude Code no longer finds it in a very long chat.
      const { firstPrompt = '' } = session;
      const key = session.cwd?.toLowerCase() ?? '';
      const cwd = spelling.get(key) ?? session.cwd;
      // Chats in the temp folder are leftovers of tests and scripts.
      if (!cwd || isInside(cwd, tmpdir())) return [];
      if (!firstPrompt && !customTitle) return [];
      if (TICKET_COPY.test(cwd)) return [];
      spelling.set(key, cwd);
      return [
        {
          id: sessionId,
          title: titleOf(session),
          first: firstPrompt.slice(0, LONGEST_FIRST),
          project: cwd,
          projectName: basename(cwd) || cwd,
          startedAt: createdAt ?? null,
          lastUsed: lastModified,
        },
      ];
    });
  };

  const findTitle = async (id: string, project: string) => {
    const session = await getSessionInfo(id, { dir: project });
    return session?.customTitle && titleOf(session);
  };

  const findFile = async (id: string) => {
    const file = `${id}.jsonl`;
    const all = await readdir(SAVED_CHATS).catch(() => []);
    const folders = all.filter((each) =>
      existsSync(join(SAVED_CHATS, each, file))
    );
    const { cwd } = (await getSessionInfo(id)) ?? {};
    const folder = pickFolder(folders, cwd);
    return folder && join(SAVED_CHATS, folder, file);
  };

  const findEnd = async (id: string) => {
    const file = await findFile(id);
    return file ? (await stat(file)).size : 0;
  };

  const readNew = async (id: string, from: number) => {
    const file = await findFile(id);
    if (file) return readElsewhere(file, from);
    return { messages: [], last: undefined, end: from };
  };

  const readAll = async (id: string) => {
    const file = await findFile(id);
    return file ? readLines(await readFile(file, 'utf8')) : [];
  };

  const readSaid = async (chatId: string): Promise<SpokenSchema> => {
    try {
      const lines = await readAll(chatId);
      return { chatId, missing: !lines.length, lines: readSpoken(lines) };
    } catch (error) {
      console.error(error);
      return { chatId, missing: true, lines: [] };
    }
  };

  const readUntold = async (id: string, project: string) => {
    const lines = findUntold(await readAll(id));
    const items = readMessages(lines.flatMap(toMessages), project);
    return { items, last: lines.at(-1)?.uuid };
  };

  const read = async (id: string): Promise<ChatState> => {
    const session = await getSessionInfo(id);
    if (!session?.cwd) throw new Error('This chat could not be found.');
    const project = session.cwd;
    const messages = await getSessionMessages(id, { dir: project });
    const all = addOthers(messages, await readAll(id));
    const items = readMessages(all, project);
    return {
      id,
      project,
      title: titleOf(session),
      items: items.map((item) =>
        item.kind === 'step' && item.state === 'running'
          ? { ...item, state: 'stopped' }
          : item
      ),
      live: '',
      busy: false,
      asks: [],
      running: null,
      plan: false,
    };
  };

  return { list, read, readSaid, readUntold, findTitle, findEnd, readNew };
};
