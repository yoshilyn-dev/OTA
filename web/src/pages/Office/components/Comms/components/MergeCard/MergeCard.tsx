import { ThrowAway } from '../ThrowAway/ThrowAway';

import { Problem } from '~/components/Problem/Problem';
import { useTicketAction } from '~/hooks/queries/boardQueries';
import { useFocusBack } from '~/hooks/useFocusBack';
import type { BoardTicket } from '~/utils/findTicketOf';
import { joinWords } from '~/utils/joinWords';

type Props = {
  project: string;
  ticket: BoardTicket;
  copies: boolean;
  onChanges: (ticket: number) => void;
  onAnswered: () => void;
};

export const MergeCard = ({
  project,
  ticket,
  copies,
  onChanges,
  onAnswered,
}: Props) => {
  const { mutate, isPending, error } = useTicketAction(project, onAnswered);
  useFocusBack(isPending);
  const { together, discarded } = ticket;
  const numbers = joinWords(together.map(({ id }) => id));

  return (
    <fieldset disabled={isPending}>
      <h3>{`${numbers} passed. Shall I merge?`}</h3>
      <ul className='together'>
        {together.map(({ id, title }) => (
          <li key={id}>
            <b>{id}</b> {title}
          </li>
        ))}
      </ul>
      <ThrowAway
        project={project}
        ticket={ticket.id}
        together={discarded}
        copies={copies}
        onAnswered={onAnswered}
      >
        <button
          type='button'
          className='button'
          onClick={() => mutate({ action: 'mergeTicket', ticket: ticket.id })}
        >
          Merge
        </button>
        <button
          type='button'
          className='button line'
          onClick={() => onChanges(ticket.id)}
        >
          See the changes
        </button>
      </ThrowAway>
      {error && <Problem text='It could not be merged.' error={error} />}
    </fieldset>
  );
};
