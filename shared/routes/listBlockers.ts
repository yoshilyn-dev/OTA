import type { StepSchema, TicketSchema } from '../board';
import { DONE } from '../steps';

import { findKind } from './findKind';

type Part = Pick<
  TicketSchema,
  'id' | 'request' | 'step' | 'state' | 'after' | 'home'
>;

/** Whether it works on what was, or is being, changed. */
export const isInFolder = (ticket: Part, steps: StepSchema[]): boolean => {
  if (ticket.step === DONE) return false;
  const kind = findKind(steps, ticket.step);
  return kind === 'build' || kind === 'check' || kind === 'commit'
    ? true
    : ticket.home !== null;
};

/** Whoever is on an "Anything" step may change files too. */
export const usesFolder = (ticket: Part, steps: StepSchema[]): boolean =>
  isInFolder(ticket, steps) || findKind(steps, ticket.step) === 'task';

/**
 * The tickets of the same request that have to come first. They share one
 * folder, so only building goes together with building, and checks with checks.
 */
export const listBlockers = (
  ticket: Part,
  tickets: Part[],
  steps: StepSchema[]
): number[] => {
  if (ticket.state !== 'waiting' || !usesFolder(ticket, steps)) return [];
  const kind = findKind(steps, ticket.step);
  const isInTheWay = (other: Part) => {
    if (other.id === ticket.id || other.request !== ticket.request)
      return false;
    if (other.step === DONE) return false;
    const otherKind = findKind(steps, other.step);
    const isBuilding = otherKind === 'build';
    const isWorking = other.state === 'working' && usesFolder(other, steps);
    if (kind === 'build') {
      const isBuilt = other.home !== null && !isBuilding;
      if (ticket.after.includes(other.id) && !isBuilt) return true;
      return isWorking && !isBuilding;
    }
    const isBuilt = isInFolder(ticket, steps);
    if (isBuilding) return isWorking || (isBuilt && other.state === 'waiting');
    return isWorking && !(kind === 'check' && otherKind === 'check');
  };
  return tickets.filter(isInTheWay).map(({ id }) => id);
};
