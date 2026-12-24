import type { ChatItem, ChatState, OfficeEvent } from './contract';

const putItem = (items: ChatItem[], item: ChatItem) => {
  const at = items.findLastIndex(({ id }) => id === item.id);
  return at < 0 ? [...items, item] : items.with(at, item);
};

const settle = (chat: ChatState, seq: number, note?: string): ChatState => {
  const items = chat.items.map((item) =>
    item.kind === 'step' && item.state === 'running'
      ? { ...item, state: 'stopped' as const }
      : item
  );
  if (chat.live) {
    items.push({ id: `live-${seq}`, kind: 'claude', text: chat.live });
  }
  const last = items.at(-1);
  const said = last?.kind === 'note' && last.text === note;
  if (note && !said)
    items.push({ id: `note-${seq}`, kind: 'note', text: note });
  return { ...chat, items, live: '', busy: false };
};

export const applyEvent = (chat: ChatState, event: OfficeEvent): ChatState => {
  switch (event.kind) {
    case 'started':
      return { ...chat, busy: true };
    case 'running':
      return { ...chat, running: event.data };
    case 'text':
      return { ...chat, live: chat.live + event.data.text };
    case 'item': {
      const live = event.data.kind === 'claude' ? '' : chat.live;
      return { ...chat, live, items: putItem(chat.items, event.data) };
    }
    case 'elsewhere': {
      const items = event.data.items.reduce(putItem, chat.items);
      return { ...chat, items };
    }
    case 'ask':
      return { ...chat, asks: [...chat.asks, event.data] };
    case 'answered': {
      const { askId } = event.data;
      return { ...chat, asks: chat.asks.filter(({ id }) => id !== askId) };
    }
    case 'title':
      return { ...chat, title: event.data.title };
    case 'plan':
      return { ...chat, plan: event.data.plan };
    case 'ended': {
      const { stopped, problem } = event.data;
      return settle(chat, event.seq, stopped ? 'Stopped.' : problem);
    }
    case 'closed':
      return {
        ...settle(chat, event.seq, event.data.problem),
        asks: [],
        running: null,
      };
  }
};
