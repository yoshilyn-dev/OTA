import type { SavedLine } from './readLines';
import type { RawMessage } from './readMessage';

export const toMessages = (line: SavedLine): RawMessage[] => {
  const { type, uuid, attachment, isMeta, isSidechain } = line;
  if (isSidechain) return [];
  if (type === 'user' || type === 'assistant') {
    return [{ ...line, is_meta: isMeta }];
  }
  // What you type while Claude is busy is saved in its own way.
  const isTyped =
    attachment?.type === 'queued_command' &&
    attachment.commandMode === 'prompt';
  if (!isTyped) return [];
  const message = { content: attachment.prompt };
  const is_meta = isMeta || attachment.isMeta;
  const id = attachment.source_uuid ?? uuid;
  return [{ type: 'user', uuid: id, message, is_meta }];
};
