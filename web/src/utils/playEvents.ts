import { applyEvent } from '~shared/applyEvent';
import type { OfficeEvent, RequestResult } from '~shared/contract';

type ReadChat = RequestResult['readChat'];

export const playEvents = (read: ReadChat, events: OfficeEvent[]): ReadChat =>
  events.reduce(
    ({ chat, seq }, event) =>
      event.chatId === chat.id && event.seq > seq
        ? { chat: applyEvent(chat, event), seq: event.seq }
        : { chat, seq },
    read
  );
