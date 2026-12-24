import { joinWords } from './joinWords';

import type { StepSchema, TicketSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { findKind } from '~shared/routes/findKind';
import { readBlockId } from '~shared/routes/readBlockId';
import { DONE } from '~shared/steps';

type Part = Pick<TicketSchema, 'id' | 'step' | 'state' | 'next'>;

/** The tickets of a split that wait together all go on with one yes. */
export const askToGo = (
  ticket: Part,
  together: Part[],
  steps: StepSchema[]
): string => {
  const parts = together.filter(
    ({ id, step, state, next }) =>
      id !== ticket.id &&
      step === ticket.step &&
      state === 'ready' &&
      next !== DONE
  );
  const all = [ticket, ...parts].toSorted((a, b) => a.id - b.id);
  const what = `ticket${parts.length ? 's' : ''} ${joinWords(all.map(({ id }) => id))}`;
  const ends = all.flatMap(({ next }) => next ?? []);
  if (!ends.length) return `Go on with ${what}?`;
  if (ends.every((end) => end === DONE)) return `Finish ${what}?`;

  const blocks = ends.filter((end) => end !== DONE).map(readBlockId);
  const names = blocks.map(({ agent }) =>
    agent ? nameAgent(agent) : 'whoever is free'
  );
  const who = joinWords([...new Set(names)]);
  const isCommit = blocks.every(
    ({ step }) => findKind(steps, step) === 'commit'
  );
  return isCommit ? `Let ${who} commit ${what}?` : `Hand ${what} to ${who}?`;
};
