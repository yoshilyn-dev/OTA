import type { ReactNode } from 'react';

import { Checks } from '../../../Checks/Checks';

import { describeRounds } from '~/utils/describeRounds';
import { describeTicketHow } from '~/utils/describeTicketHow';
import type { BoardTicket } from '~/utils/findTicketOf';
import { isLive } from '~/utils/isLive';
import { joinWords } from '~/utils/joinWords';
import { DONE } from '~shared/steps';

type Props = {
  ticket: BoardTicket;
  /** Empty when there is only one. */
  route: string;
  need: string;
  nearLimit: string;
  restsUntil: string;
  selected: boolean;
  onSelect: (ticket: number) => void;
  onReplay: (ticket: number) => void;
  children: ReactNode;
};

export const Ticket = ({
  ticket,
  route,
  need,
  nearLimit,
  restsUntil,
  selected,
  onSelect,
  onReplay,
  children,
}: Props) => {
  const { id, title, step, state, act, checks, rounds } = ticket;
  const { waitsFor, ready } = ticket;
  const done = step === DONE;
  const now = isLive(ticket);
  const back = describeRounds(rounds);
  const how = describeTicketHow(ticket);

  return (
    <li className='slot'>
      {children && <div className='perch'>{children}</div>}
      <button
        type='button'
        className={`ticket${now ? ' now' : ''}${done ? ' done' : ''}`}
        data-key={`ticket ${id}`}
        aria-pressed={selected}
        onClick={() => onSelect(id)}
      >
        <b>{id}</b>
        {route && <span className='ticket-route'>{route}</span>}
        <strong>{title}</strong>
        {how && <span className='ticket-how'>{how}</span>}
        {act && state === 'working' && !need && <code>{act}</code>}
        {!done && back && <span className='ticket-note'>{back}</span>}
        {waitsFor.length > 0 && (
          <span className='ticket-note'>{`Waits for ${joinWords(waitsFor)}`}</span>
        )}
        {restsUntil && !waitsFor.length && (
          <span className='ticket-note'>{`Waits until ${restsUntil}`}</span>
        )}
        {ready && <span className='ticket-note'>{ready}</span>}
        {!done && nearLimit && <span className='ticket-note'>{nearLimit}</span>}
        {!done && checks.length > 0 && <Checks checks={checks} />}
        {need && <span className='need'>{need}</span>}
      </button>
      {done && (
        <button
          type='button'
          className='replay-ticket'
          aria-label={`Replay ticket ${id}`}
          onClick={() => onReplay(id)}
        >
          Replay
        </button>
      )}
    </li>
  );
};
