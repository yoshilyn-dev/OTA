import { describe, expect, it } from 'vitest';

import type { TicketSchema } from './board';
import { describeReady } from './describeReady';
import { DONE } from './steps';

type Part = Parameters<typeof describeReady>[0];

const ticket = (part: Partial<Part> = {}): Part => ({
  state: 'ready',
  swarm: null,
  picked: false,
  step: 'doing',
  next: null,
  ...part,
});
const version = (state: TicketSchema['state'], part: Partial<Part> = {}) =>
  ticket({ state, swarm: 4, ...part });

describe('describeReady', () => {
  const built = version('ready');

  it('says nothing about a ticket that is not ready', () => {
    const working = version('working');
    expect(describeReady(working, [working, built])).toBe('');
  });
  it('says that a version waits while others are still being built', () => {
    const said = 'Waits for the other versions.';
    expect(describeReady(built, [built, version('working')])).toBe(said);
    expect(describeReady(built, [built, version('waiting')])).toBe(said);
    expect(describeReady(built, [built, version('yours')])).toBe(said);
  });
  it('says that it waits for the pick once all are built', () => {
    expect(describeReady(built, [built, version('ready')])).toBe(
      'Waits for the pick.'
    );
  });
  it('waits for the pick while another version is with whoever picks', () => {
    const picking = version('working', { step: 'review' });
    expect(describeReady(built, [picking, built])).toBe('Waits for the pick.');
  });
  it('waits for the pick until you have merged the winner', () => {
    const winner = version('yours', {
      step: 'review',
      picked: true,
      next: DONE,
    });
    expect(describeReady(built, [winner, built])).toBe('Waits for the pick.');
  });
  it('does not look at tickets outside its swarm', () => {
    const others = [ticket({ state: 'working' }), version('working')];
    const own = version('ready', { swarm: 9 });
    expect(describeReady(own, [own, ...others])).toBe('Waits for the pick.');
  });
  it('leaves the words for all other tickets as they were', () => {
    const over = ticket({ next: DONE });
    const asked = ticket({ next: 'doing/backend' });
    expect(describeReady(over, [over])).toBe('Ready. Waits for the others.');
    expect(describeReady(asked, [asked])).toBe('Goes on with your yes.');
  });
});
