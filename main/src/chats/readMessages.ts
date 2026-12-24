import { type RawMessage, readMessage } from './readMessage';

import type { ChatItem } from '~shared/contract';

export const readMessages = (
  messages: RawMessage[],
  project: string,
  older?: Map<string, ChatItem>
): ChatItem[] => {
  const items = new Map<string, ChatItem>();
  const find = (id: string) => items.get(id) ?? older?.get(id);
  for (const message of messages) {
    for (const item of readMessage(message, project, find)) {
      items.set(item.id, item);
    }
  }
  return [...items.values()];
};
