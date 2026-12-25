import { useEffect, useRef, useState } from 'react';

import { Ask } from './components/Ask/Ask';
import { ChatHead } from './components/ChatHead/ChatHead';
import { Composer } from './components/Composer/Composer';
import { Feed } from './components/Feed/Feed';
import { LiveReply } from './components/LiveReply/LiveReply';
import { Message } from './components/Message/Message';

import { Problem } from '~/components/Problem/Problem';
import {
  useChatQuery,
  useListedChat,
  useOpenChatsQuery,
  useSendMessage,
  useStartChat,
} from '~/hooks/queries/chatQueries';
import type { ChatItem, RequestPayload } from '~shared/contract';

type Sending = { id: number; text: string; images: number; after: number };

const NO_ITEMS: ChatItem[] = [];

type Props = {
  project: string;
  projectName: string;
  chatId: string | null;
  hints: string[];
  onStarted: (chatId: string) => void;
  onNewChat?: () => void;
  onProject: () => void;
  /** To the comms it came from. */
  onBack?: () => void;
  /** To the list it came from. */
  onList?: () => void;
};

export const Chat = ({
  project,
  projectName,
  chatId,
  hints,
  onStarted,
  onNewChat,
  onProject,
  onBack,
  onList,
}: Props) => {
  const { data: chat, ...read } = useChatQuery(chatId);
  const { data: listed } = useListedChat(chatId);
  const openChats = useOpenChatsQuery();
  const startChat = useStartChat();
  const sendMessage = useSendMessage();
  const [sending, setSending] = useState<Sending[]>([]);
  const [sent, setSent] = useState(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const focusInput = () => input.current?.focus();

  useEffect(() => input.current?.focus(), []);

  const items = chat?.items ?? NO_ITEMS;
  const asks = chat?.asks ?? [];
  const [ask] = asks;
  const waiting = sending.filter(
    ({ text, after }) =>
      !items
        .slice(after)
        .some((item) => item.kind === 'you' && item.text === text)
  );
  const isOpen = openChats.data?.some(({ id }) => id === chatId) ?? false;
  const busy = chat?.busy ?? false;
  const asleep = Boolean(chat && openChats.data && !isOpen);
  const pose = asks.length
    ? 'ask'
    : busy || waiting.length
      ? 'work'
      : asleep
        ? 'sleep'
        : 'idle';

  const send = async (
    message: Omit<RequestPayload<'sendMessage'>, 'chatId'>
  ) => {
    const { text, images } = message;
    const id = sent + 1;
    setSent(id);
    setSending((all) => [
      ...all,
      { id, text, images: images.length, after: items.length },
    ]);
    const forget = () =>
      setSending((all) => all.filter((one) => one.id !== id));
    try {
      if (chatId) {
        await sendMessage.mutateAsync({ chatId, ...message });
        forget();
      } else {
        // Stays until the new chat has been read, which has it as well.
        const started = await startChat.mutateAsync({ project, ...message });
        onStarted(started.chatId);
      }
    } catch (error) {
      forget();
      throw error;
    }
  };

  return (
    <section className='chat' aria-label='Chat with Claude'>
      <ChatHead
        title={chat?.title || listed?.title || listed?.first || 'New chat'}
        projectName={projectName}
        running={isOpen ? (chat?.running ?? null) : null}
        onProject={onProject}
        onNewChat={chatId ? onNewChat : undefined}
        onBack={onBack}
        onList={onList}
      />
      <Feed key={chat ? 'chat' : 'empty'} items={items} sent={sent}>
        {!chatId && !waiting.length && (
          <p className='note'>
            Claude can read and change the files in this folder.
          </p>
        )}
        {chatId && read.isPending && !waiting.length && (
          <p className='note'>Opening the chat.</p>
        )}
        {read.isError && (
          <Problem
            text='This chat could not be opened.'
            error={read.error}
            onRetry={read.refetch}
          />
        )}
        {chatId && <LiveReply chatId={chatId} />}
        {waiting.map(({ id, text, images }) => (
          <Message key={id} text={text} images={images} />
        ))}
        {ask && (
          <Ask
            key={ask.id}
            ask={ask}
            more={asks.length - 1}
            onAnswered={focusInput}
          />
        )}
      </Feed>
      <Composer
        chatId={chatId}
        project={project}
        hints={hints}
        input={input}
        isOpen={isOpen}
        busy={busy}
        plan={chat?.plan ?? false}
        pose={pose}
        answered={items.at(-1)?.kind === 'claude'}
        ready={chatId ? Boolean(chat) : !startChat.isPending}
        onSend={send}
      />
    </section>
  );
};
