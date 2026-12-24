import { useEffect, useRef } from 'react';

import { Feed } from '../Chat/components/Feed/Feed';
import { LiveReply } from '../Chat/components/LiveReply/LiveReply';

import { Problem } from '~/components/Problem/Problem';
import { useBoardQuery } from '~/hooks/queries/boardQueries';
import { useChatQuery } from '~/hooks/queries/chatQueries';
import { nameAgent } from '~shared/nameAgent';

const EVERY = 2000;

type Props = {
  project: string;
  agent: string;
  chatId: string;
  ticket: number;
  onBack: () => void;
};

export const RunChat = ({
  project,
  agent,
  chatId,
  ticket: id,
  onBack,
}: Props) => {
  const { data: board } = useBoardQuery(project);
  const ticket = board?.tickets.find((one) => one.id === id);
  const isWorking =
    ticket?.state === 'working' && ticket.runs.at(-1)?.chatId === chatId;
  const { data: chat, ...read } = useChatQuery(
    chatId,
    isWorking ? EVERY : undefined
  );
  const items = chat?.items ?? [];
  const { refetch } = read;
  const wasWorking = useRef(isWorking);
  useEffect(() => {
    // Its last words can be newer than the last time it was read.
    if (wasWorking.current && !isWorking) refetch();
    wasWorking.current = isWorking;
  }, [isWorking, refetch]);

  return (
    <section className='run-chat' aria-label={`What ${nameAgent(agent)} did`}>
      <header className='chat-head'>
        <h2>{`What ${nameAgent(agent)} did`}</h2>
        <button type='button' className='button line' onClick={onBack}>
          Back to comms
        </button>
        <p>
          {`Ticket ${id}${ticket ? `, ${ticket.title}` : ''}`}
          {isWorking && ' (working on it now)'}
        </p>
      </header>
      <Feed key={chat ? 'chat' : 'empty'} items={items} sent={0}>
        {read.isPending && <p className='note'>Opening the chat.</p>}
        {read.isError && (
          <Problem
            text='This chat could not be opened.'
            error={read.error}
            onRetry={read.refetch}
          />
        )}
        {chat && !items.length && <p className='note'>Nothing here yet.</p>}
        <LiveReply chatId={chatId} />
      </Feed>
    </section>
  );
};
