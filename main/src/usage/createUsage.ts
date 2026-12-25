import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';

import { addUpTokens, DAYS } from './addUpTokens';
import { createProjectFinder } from './createProjectFinder';
import { readSpans } from './readSpans';
import { readTokens, type Spent } from './readTokens';

import type { UsageSchema } from '~shared/contract';

const DAY = 86_400_000;
const PATIENCE = 10_000;

type Chat = { size: number; mtimeMs: number; spent: Spent[] };

type Props = {
  folder: string;
  askLimits: () => Promise<unknown>;
};

export const createUsage = ({ folder, askLimits }: Props) => {
  let known = new Map<string, Chat>();

  const readChat = async (file: string, since: number) => {
    const { size, mtimeMs } = await stat(file);
    if (mtimeMs < since) return null;
    const chat = known.get(file);
    if (chat?.size === size && chat.mtimeMs === mtimeMs) return chat;
    return { size, mtimeMs, spent: readTokens(await readFile(file)) };
  };

  const readChats = async (since: number) => {
    const files = await readdir(folder, { recursive: true }).catch(() => []);
    const chats = new Map<string, Chat>();
    for (const file of files.filter((each) => each.endsWith('.jsonl'))) {
      // A chat can be deleted in the meantime.
      const chat = await readChat(join(folder, file), since).catch(() => null);
      if (chat) chats.set(join(folder, file), chat);
    }
    known = chats;
    return [...chats.values()].flatMap(({ spent }) => spent);
  };

  /** Without a connection the answer can take minutes. */
  const readLimits = async () => {
    const tooLate = setTimeout(PATIENCE, null, { ref: false });
    const answer = await Promise.race([askLimits(), tooLate]).catch(() => null);
    return readSpans(answer);
  };

  return async (now = Date.now()): Promise<UsageSchema> => {
    const [limits, spent] = await Promise.all([
      readLimits(),
      readChats(now - (DAYS + 1) * DAY),
    ]);
    return { limits, ...addUpTokens(spent, now, createProjectFinder()) };
  };
};
