import { memo, useEffect, useMemo, useState } from 'react';

import { Feed } from '../Chat/components/Feed/Feed';
import { Line } from '../Comms/components/Line/Line';
import { Speaker } from '../Comms/components/Speaker/Speaker';

import { Markdown } from '~/components/Markdown/Markdown';
import { Problem } from '~/components/Problem/Problem';
import { useBoardQuery, useTicketQuery } from '~/hooks/queries/boardQueries';
import { useReplayQuery } from '~/hooks/queries/replayQueries';
import { useSetupQuery } from '~/hooks/queries/setupQueries';
import {
  buildTimeline,
  type TimelineItem,
  type TimelineNotice,
} from '~/utils/buildTimeline';
import { chooseMascot } from '~/utils/chooseMascot';
import { AT_START, createPlayer, SPEEDS } from '~/utils/createPlayer';
import { nameDay } from '~/utils/nameDay';
import { namePastStep } from '~/utils/namePastStep';
import type { FlowSchema, StepSchema, TicketSchema } from '~shared/board';
import type { ChatItem } from '~shared/contract';
import { nameAgent } from '~shared/nameAgent';

const NO_RUNS: TicketSchema['runs'] = [];
const NO_STEPS: StepSchema[] = [];
const NO_ITEMS: ChatItem[] = [];
const NOTHING: ReturnType<typeof buildTimeline> = { items: [], notices: [] };
const CLOCK = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
});
const ignore = () => {};

const describeNotice = (notice: TimelineNotice, steps: StepSchema[]) => {
  if (notice.kind === 'said') {
    return 'Older messages can be missing. The board only keeps the last 300.';
  }
  const { agent, step } = notice.run;
  return `${nameAgent(agent)} (${namePastStep(step, steps)}): this chat is no longer saved, so its words are missing.`;
};

type RowProps = { item: TimelineItem; flow: FlowSchema | undefined };

const Row = memo(({ item, flow }: RowProps) => {
  const steps = flow?.steps ?? NO_STEPS;
  switch (item.kind) {
    case 'move':
      return (
        <p className='replay-move'>
          {`${namePastStep(item.from, steps)} → ${namePastStep(item.to, steps)}`}
        </p>
      );
    case 'said':
      return (
        <Line
          said={item.said}
          mascot={chooseMascot(item.said.from, flow)}
          isNew={false}
          onTyped={ignore}
        />
      );
    case 'chat':
      return (
        <Speaker agent={item.agent} mascot={chooseMascot(item.agent, flow)}>
          <Markdown text={item.text} />
        </Speaker>
      );
  }
});

type Props = { project: string; ticket: number; onBack: () => void };

export const Replay = ({ project, ticket: id, onBack }: Props) => {
  const { data: board } = useBoardQuery(project);
  const { data: setup } = useSetupQuery(project);
  const { data: ticket, ...opened } = useTicketQuery(project, id);
  const said = board?.said;
  const runs = ticket?.runs ?? NO_RUNS;
  const { data, ...read } = useReplayQuery(runs);
  const [now, setNow] = useState(AT_START);
  const [player] = useState(() => createPlayer(setNow));
  useEffect(() => player.pause, [player]);

  const { items, notices } = useMemo(
    () =>
      ticket && said && data
        ? buildTimeline({ ticket, said, chats: data.chats })
        : NOTHING,
    [ticket, said, data]
  );
  const flow = setup?.flow;
  const steps = flow?.steps ?? NO_STEPS;
  const shown = items.slice(0, now.shown);
  const last = shown.at(-1);
  const isOver = last !== undefined && last === items.at(-1);

  return (
    <section className='comms' aria-label={`Replay of ticket ${id}`}>
      <header className='comms-head'>
        <div className='comms-title'>
          <h2>{`Replay of ticket ${id}`}</h2>
          <button type='button' className='button line' onClick={onBack}>
            Back to comms
          </button>
        </div>
        {ticket && <h3>{ticket.title}</h3>}
        {runs.length > 0 && (
          <ol className='replay-crew' aria-label='Who worked on it, in order'>
            {runs.map(({ agent, step }, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: one agent can be in it more than once
              <li key={index}>
                <b>{nameAgent(agent)}</b> {namePastStep(step, steps)}
              </li>
            ))}
          </ol>
        )}
        {notices.map((notice) => (
          <p
            key={notice.kind === 'chat' ? notice.run.chatId : notice.kind}
            className='replay-notice'
          >
            {describeNotice(notice, steps)}
          </p>
        ))}
      </header>
      <Feed label='Replay' items={NO_ITEMS} sent={0}>
        {ticket === null && (
          <p className='note'>This ticket is no longer on the board.</p>
        )}
        {opened.error && !ticket && (
          <Problem
            text='The ticket could not be opened.'
            error={opened.error}
            onRetry={opened.refetch}
          />
        )}
        {ticket && read.isPending && <p className='note'>Opening the chats.</p>}
        {read.isError && (
          <Problem
            text='The chats could not be opened.'
            error={read.error}
            onRetry={read.refetch}
          />
        )}
        {ticket && data && !shown.length && (
          <p className='note'>
            {items.length
              ? 'Press Play to see what happened, in order.'
              : 'Nothing was saved about this ticket.'}
          </p>
        )}
        {shown.map((item) => (
          <div key={item.id} className='row replay-row'>
            <Row item={item} flow={flow} />
          </div>
        ))}
      </Feed>
      <div className='replay-bar'>
        <button
          type='button'
          className='button'
          disabled={!items.length}
          onClick={() =>
            now.isPlaying ? player.pause() : player.play(items.length)
          }
        >
          {now.isPlaying ? 'Pause' : isOver ? 'Play again' : 'Play'}
        </button>
        <fieldset>
          <legend className='unseen'>Speed</legend>
          {SPEEDS.map((speed) => (
            <button
              key={speed}
              type='button'
              className='toggle'
              aria-pressed={speed === now.speed}
              onClick={() => player.setSpeed(speed)}
            >
              {`${speed}x`}
            </button>
          ))}
        </fieldset>
        <p className='replay-place'>
          {`${shown.length} of ${items.length}`}
          {last &&
            `, ${nameDay(last.at, Date.now(), 'short')} ${CLOCK.format(last.at)}`}
        </p>
      </div>
    </section>
  );
};
