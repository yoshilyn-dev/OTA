import type { StepSchema, TicketSchema } from '../board';
import { DONE } from '../steps';

import { findKind } from './findKind';
import { usesFolder } from './listBlockers';

type Part = Pick<
  TicketSchema,
  'id' | 'request' | 'step' | 'state' | 'after' | 'home' | 'files' | 'runs'
>;

const toPath = (file: string) =>
  file.replaceAll('\\', '/').replace(/^\.\//, '').toLowerCase();

const isApart = (some: Part[], others: Part[]) => {
  if ([...some, ...others].some(({ files }) => !files.length)) return false;
  const taken = new Set(some.flatMap(({ files }) => files.map(toPath)));
  return !others.some(({ files }) =>
    files.some((file) => taken.has(toPath(file)))
  );
};

/**
 * Without copies, all requests are built in your own folder. These tickets of
 * other requests have it, because they could change the same files.
 */
export const listHolders = (
  ticket: Part,
  tickets: Part[],
  steps: StepSchema[]
): number[] => {
  if (ticket.state !== 'waiting' || !usesFolder(ticket, steps)) return [];
  const inFolder = tickets.filter(
    (each) => each.step !== DONE && usesFolder(each, steps)
  );
  const started = inFolder.filter(
    ({ step, state, runs }) =>
      !['build', 'task'].includes(findKind(steps, step) ?? '') ||
      state === 'working' ||
      // After any other step it has let go of the folder again.
      runs.some(
        (run) => run.step === step || findKind(steps, run.step) === 'build'
      )
  );
  const listOf = (request: number) =>
    inFolder.filter((each) => each.request === request);
  const { request } = ticket;
  // Judged per request, or two could wait for each other's tickets forever.
  if (started.some((each) => each.request === request)) return [];
  return started
    .filter((each) => !isApart(listOf(request), listOf(each.request)))
    .map(({ id }) => id);
};
