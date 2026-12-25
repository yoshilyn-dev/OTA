import type { TicketSchema } from './board';
import { DONE } from './steps';

type Ticket = Pick<
  TicketSchema,
  'state' | 'swarm' | 'picked' | 'step' | 'next'
>;

/** Empty while it does not wait for something else to go on. */
export const describeReady = (
  { state, swarm, picked, step, next }: Ticket,
  tickets: Ticket[]
): string => {
  if (state !== 'ready') return '';
  if (next === DONE) return 'Ready. Waits for the others.';
  if (swarm === null || picked) return 'Goes on with your yes.';
  // The one that stands for the pick has moved on to the step of the reviewer.
  const isBuilding = tickets.some(
    (each) =>
      each.swarm === swarm && each.step === step && each.state !== 'ready'
  );
  return isBuilding ? 'Waits for the other versions.' : 'Waits for the pick.';
};
