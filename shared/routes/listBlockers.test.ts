import { describe, expect, it } from 'vitest';

import type { TicketSchema } from '../board';
import { USUAL_STEPS } from '../steps';

import { listBlockers } from './listBlockers';

type Part = Parameters<typeof listBlockers>[0];
const part = (
  id: number,
  step: string,
  state: TicketSchema['state'],
  more: Partial<Part> = {}
): Part => ({
  ...{ id, request: 1, step, state, after: [], home: null },
  ...more,
});
const find = (ticket: Part, ...others: Part[]) =>
  listBlockers(ticket, [ticket, ...others], USUAL_STEPS);

describe('listBlockers', () => {
  it('builds together, and checks when nobody builds', () => {
    const doing = part(1, 'doing', 'waiting');
    expect(find(doing, part(2, 'doing', 'working'))).toEqual([]);
    const review = part(3, 'review', 'waiting');
    const others = [part(2, 'doing', 'working'), part(4, 'review', 'working')];
    expect(find(review, doing, ...others)).toEqual([1, 2]);
    expect(find(doing, part(4, 'review', 'working'))).toEqual([4]);
  });
  it('waits for a ticket it needs until that is built', () => {
    const doing = part(2, 'doing', 'waiting', { after: [1] });
    expect(find(doing, part(1, 'doing', 'yours'))).toEqual([1]);
    const built = part(1, 'review', 'waiting', { home: 'doing/bob' });
    expect(find(doing, built)).toEqual([]);
  });
  it('leaves the folder to whoever does something else in it', () => {
    const steps = USUAL_STEPS.map((step) =>
      step.id === 'todo' ? { ...step, kind: 'task' as const } : step
    );
    const task = part(1, 'todo', 'waiting');
    const build = (state: TicketSchema['state']) => part(2, 'doing', state);
    expect(listBlockers(task, [build('working')], steps)).toEqual([2]);
    expect(listBlockers(task, [build('waiting')], steps)).toEqual([]);
  });
  it('does not care about other requests, or work that only reads', () => {
    const review = part(3, 'review', 'waiting');
    expect(find(review, part(2, 'doing', 'working', { request: 2 }))).toEqual(
      []
    );
    const spec = part(1, 'spec', 'waiting');
    expect(find(spec, part(2, 'doing', 'working'))).toEqual([]);
    expect(find(part(5, 'doing', 'working'), review)).toEqual([]);
  });
});
