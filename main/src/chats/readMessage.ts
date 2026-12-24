import { stripVTControlCharacters } from 'node:util';

import { cutText } from './cutText';
import { describeStep } from './describeStep';
import { readMissed } from './readMissed';

import type { ChatItem } from '~shared/contract';

type Block = {
  type: string;
  id?: string;
  text?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  is_error?: boolean;
  content?: unknown;
};
export type RawMessage = {
  type: string;
  uuid?: string;
  message?: unknown;
  parent_tool_use_id?: string | null;
  isCompactSummary?: boolean;
  is_meta?: boolean;
  isSynthetic?: boolean;
};

const LONGEST_OUTPUT = 20_000;
const FOR_CLAUDE =
  /^\s*<(task-notification|system-reminder|local-command-caveat|artifact-content)/;
const REFUSED = /^(The user (said no|doesn't want)|Stopped\.)/;
const INTERRUPTED = /^\[Request interrupted by user/;

const toBlocks = (content: unknown): Block[] => {
  if (typeof content === 'string') return [{ type: 'text', text: content }];
  return Array.isArray(content) ? content : [];
};

const joinText = (content: unknown) =>
  toBlocks(content)
    .flatMap(({ type, text }) => (type === 'text' && text ? [text] : []))
    .join('\n');

const readTag = (text: string, tag: string) =>
  text.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]?.trim();

const readYours = (id: string, blocks: Block[]): ChatItem[] => {
  const text = joinText(blocks);
  const images = blocks.filter(({ type }) => type === 'image').length;
  if (INTERRUPTED.test(text)) return [{ id, kind: 'note', text: 'Stopped.' }];

  const command = readTag(text, 'command-name');
  if (command) {
    const typed = [command, readTag(text, 'command-args')];
    const line = typed.filter(Boolean).join(' ');
    return [{ id, kind: 'you', text: line, images }];
  }
  const printed = readTag(text, 'local-command-stdout');
  if (printed !== undefined) {
    const note = stripVTControlCharacters(printed).replaceAll('`', '');
    return note ? [{ id, kind: 'note', text: note }] : [];
  }
  if (FOR_CLAUDE.test(text) || (!text.trim() && !images)) return [];
  return [{ id, kind: 'you', text: text.trim(), images }];
};

export const readMessage = (
  message: RawMessage,
  project: string,
  find: (id: string) => ChatItem | undefined
): ChatItem[] => {
  // Helpers have their own conversation. Only their step is shown.
  if (message.parent_tool_use_id) return [];
  const { content, model } = (message.message ?? {}) as {
    content?: unknown;
    model?: string;
  };
  const id = message.uuid ?? '';
  const blocks = toBlocks(content);

  if (message.type === 'assistant') {
    return blocks.flatMap((block, i): ChatItem[] => {
      if (block.type === 'text' && block.text?.trim()) {
        const filler = 'No response requested.';
        if (model === '<synthetic>' && block.text === filler) return [];
        return [{ id: `${id}-${i}`, kind: 'claude', text: block.text }];
      }
      if (block.type !== 'tool_use' || !block.id || !block.name) return [];
      const step = describeStep(block.name, block.input ?? {}, project);
      return [{ id: block.id, kind: 'step', state: 'running', ...step }];
    });
  }

  if (message.type !== 'user') return [];
  if (message.isCompactSummary) {
    return [{ id, kind: 'note', text: 'Older messages were summarised here.' }];
  }
  const results = blocks.filter(({ type }) => type === 'tool_result');
  if (results.length) {
    return results.flatMap((result): ChatItem[] => {
      const step = find(result.tool_use_id ?? '');
      if (step?.kind !== 'step') return [];
      const output = cutText(joinText(result.content), LONGEST_OUTPUT);
      const failed = REFUSED.test(output) ? 'stopped' : 'failed';
      const state = result.is_error ? failed : 'done';
      return [{ ...step, state, ...(output && { output }) }];
    });
  }
  if (message.is_meta || message.isSynthetic) return [];
  const missed = blocks.flatMap(({ text }) => readMissed(id, text));
  const own = blocks.filter(({ text }) => !readMissed(id, text).length);
  return [...missed, ...readYours(id, own)];
};
