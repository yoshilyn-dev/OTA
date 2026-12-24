import type { ReactNode } from 'react';

import { Checks } from '../../../Checks/Checks';

import { describeRounds } from '~/utils/describeRounds';
import type { BoardTicket } from '~/utils/findTicketOf';
import { joinWords } from '~/utils/joinWords';

type Props = {
  ticket: BoardTicket;
  need: string;
  waitsFor: number[];
  restsUntil: string;
  selected: boolean;
  onSelect: (ticket: number) => void;
  children: ReactNode;
};

export const Ticket = ({
  ticket,
  need,
  waitsFor,
  restsUntil,
  selected,
  onSelect,
  children,
}: Props) => {
  const { id, title, step, state, act, checks, rounds } = ticket;
  const done = step === 'done';
  const now = state === 'working' || state === 'yours';
  const back = describeRounds(rounds);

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
        <strong>{title}</strong>
        {act && state === 'working' && !need && <code>{act}</code>}
        {!done && back && <span className='ticket-note'>{back}</span>}
        {waitsFor.length > 0 && (
          <span className='ticket-note'>{`Waits for ${joinWords(waitsFor)}`}</span>
        )}
        {restsUntil && !waitsFor.length && (
          <span className='ticket-note'>{`Waits until ${restsUntil}`}</span>
        )}
        {state === 'ready' && (
          <span className='ticket-note'>Passed. Waits for the others.</span>
        )}
        {!done && checks.length > 0 && <Checks checks={checks} />}
        {need && <span className='need'>{need}</span>}
      </button>
    </li>
  );
};
