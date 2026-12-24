import { Ask } from '../../../Chat/components/Ask/Ask';
import { MergeCard } from '../MergeCard/MergeCard';
import { NeedCard } from '../NeedCard/NeedCard';
import { Speaker } from '../Speaker/Speaker';

import { useSteadyClicks } from '~/hooks/useSteadyClicks';
import { chooseMascot } from '~/utils/chooseMascot';
import type { Selected } from '~/utils/filterSaid';
import { listRequest } from '~/utils/listRequest';
import type { BoardSchema, FlowSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';

type Props = {
  project: string;
  board: BoardSchema;
  flow: FlowSchema;
  selected: Selected;
  onChanges: (ticket: number) => void;
  onAnswered: () => void;
};

export const Needs = ({
  project,
  board,
  flow,
  selected,
  onChanges,
  onAnswered,
}: Props) => {
  const { tickets, asks, copies } = board;
  const { steps } = flow;
  const cards = tickets
    .toSorted((a, b) => a.at - b.at)
    .flatMap((ticket) => {
      const own = asks.filter((ask) => ask.ticket === ticket.id);
      const [first] = own;
      const waits = ticket.state === 'yours' && ticket.need;
      if (!first && !waits) return [];
      const agent = first?.agent ?? ticket.agent ?? 'claude';
      const key = `${ticket.id} ${first?.ask.id ?? ticket.need}`;
      return [{ key, ticket, agent, ask: first?.ask, more: own.length - 1 }];
    })
    .filter(
      ({ ticket, agent }) =>
        !selected ||
        (selected.kind === 'ticket'
          ? selected.id === ticket.id
          : selected.name === agent)
    );
  // Answering one moves the others, under a mouse that may click again.
  const keepSteady = useSteadyClicks(cards.map(({ key }) => key).join());

  if (!cards.length) return null;
  return (
    <div className='needs' onClickCapture={keepSteady}>
      {cards.map(({ key, ticket, agent, ask, more }) => (
        <Speaker
          key={key}
          agent={agent}
          mascot={chooseMascot(agent, flow)}
          pose='ask'
          to='you'
        >
          {ask ? (
            <Ask
              ask={ask}
              who={nameAgent(agent)}
              more={more}
              onAnswered={onAnswered}
            />
          ) : (
            <section className='ask' aria-label={`Ticket ${ticket.id}`}>
              {ticket.need === 'merge' ? (
                <MergeCard
                  project={project}
                  ticket={ticket}
                  together={listRequest(tickets, ticket.request)}
                  copies={copies}
                  onChanges={onChanges}
                  onAnswered={onAnswered}
                />
              ) : (
                <NeedCard
                  project={project}
                  steps={steps}
                  ticket={ticket}
                  together={listRequest(tickets, ticket.request)}
                  copies={copies}
                  onAnswered={onAnswered}
                />
              )}
            </section>
          )}
        </Speaker>
      ))}
    </div>
  );
};
