import { findApart } from './findApart';
import { findParents } from './findParents';
import type { SavedLine } from './readLines';
import type { RawMessage } from './readMessage';
import { toMessages } from './toMessages';

/** Claude Code's own reader leaves out what other windows said. */
export const addOthers = (messages: RawMessage[], lines: SavedLine[]) => {
  const known = findParents(
    lines,
    messages.map(({ uuid = '' }) => uuid)
  );
  const savedAt = new Map(
    lines.map(({ uuid, timestamp }) => [uuid, timestamp])
  );
  const all = messages.map((message) => ({
    message,
    time: savedAt.get(message.uuid),
  }));
  const start = all.find(({ time }) => time)?.time ?? '';
  const typed = lines.filter(
    ({ uuid = '', attachment, timestamp: time = '' }) =>
      attachment && known.has(uuid) && time >= start
  );
  for (const line of [...findApart(lines, known), ...typed]) {
    const { timestamp: time = '' } = line;
    const at = all.findLastIndex((each) => each.time && each.time <= time);
    const added = toMessages(line).map((message) => ({ message, time }));
    all.splice(at + 1, 0, ...added);
  }
  return all.map(({ message }) => message);
};
