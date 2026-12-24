import { type KeyboardEvent, memo, type UIEvent, useState } from 'react';

import { groupByDay } from '~/utils/groupByDay';
import { isNearEnd } from '~/utils/isNearEnd';
import type { ChatSummarySchema } from '~shared/contract';

const AT_ONCE = 60;
/** Made once: one for each row is what makes long lists slow. */
const CLOCK = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

type RowProps = {
  chat: ChatSummarySchema;
  selected: boolean;
  tabStop: boolean;
  onOpen: (project: string, chatId: string) => void;
};

const Row = memo(({ chat, selected, tabStop, onOpen }: RowProps) => (
  <button
    type='button'
    className='chat-row'
    aria-current={selected}
    tabIndex={tabStop ? 0 : -1}
    onClick={() => onOpen(chat.project, chat.id)}
  >
    <strong>{chat.title || chat.first}</strong>
    <span>{chat.projectName}</span>
    <time>{CLOCK.format(chat.lastUsed)}</time>
  </button>
));

type Props = {
  chats: ChatSummarySchema[];
  selected: string | null;
  onOpen: (project: string, chatId: string) => void;
};

export const Days = ({ chats, selected, onOpen }: Props) => {
  const [count, setCount] = useState(AT_ONCE);
  const days = groupByDay(chats, Date.now(), count);
  const shown = days.flatMap((day) => day.chats);
  const tabStop = (shown.find(({ id }) => id === selected) ?? shown[0])?.id;

  const showMore = ({ currentTarget }: UIEvent) => {
    if (count >= chats.length || !isNearEnd(currentTarget)) return;
    setCount(count + AT_ONCE);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const from = buttons.indexOf(event.target as HTMLButtonElement);
    buttons[from + step]?.focus();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the buttons in it have the focus
    <div className='days' onKeyDown={handleKeyDown} onScroll={showMore}>
      {days.map(({ day, chats }) => (
        <section key={day}>
          <h2>{day}</h2>
          {chats.map((chat) => (
            <Row
              key={chat.id}
              chat={chat}
              selected={chat.id === selected}
              tabStop={chat.id === tabStop}
              onOpen={onOpen}
            />
          ))}
        </section>
      ))}
    </div>
  );
};
