import { describe, expect, it } from 'vitest';

import type { TicketSchema } from '../board';
import { USUAL_STEPS } from '../steps';

import { listHolders } from './listHolders';

type Part = Parameters<typeof listHolders>[0];
const run = { agent: 'bob', step: 'doing', chatId: '' };
const part = (
  id: number,
  state: TicketSchema['state'],
  files: string[],
  more: Partial<Part> = {}
): Part => ({
  ...{ id, request: id, step: 'doing', state, after: [], home: null },
  ...{ files, runs: state === 'waiting' ? [] : [run] },
  ...more,
});
const find = (ticket: Part, ...others: Part[]) =>
  listHolders(ticket, [ticket, ...others], USUAL_STEPS);

describe('listHolders', () => {
  it('names who has the folder, also while that one waits for you', () => {
    const next = part(2, 'waiting', ['b.ts']);
    expect(find(next, part(1, 'yours', []))).toEqual([1]);
    expect(find(next, part(1, 'working', ['.\\B.ts']))).toEqual([1]);
  });
  it('lets requests with different files go on together', () => {
    const next = part(2, 'waiting', ['b.ts']);
    expect(find(next, part(1, 'working', ['a.ts']))).toEqual([]);
    expect(find(next, part(1, 'waiting', []))).toEqual([]);
  });
  it('counts a step where anything can happen', () => {
    const steps = USUAL_STEPS.map(
      (step) => ({ ...step, kind: 'task' }) as const
    );
    const next = part(2, 'waiting', []);
    const other = part(1, 'working', []);
    expect(listHolders(next, [next, other], steps)).toEqual([1]);
    const both = [next, part(1, 'waiting', [])];
    expect(listHolders(next, both, steps)).toEqual([]);
  });
  it('forgets a step where anything could happen once it is over', () => {
    const steps = USUAL_STEPS.map((step) =>
      step.id === 'spec' ? { ...step, kind: 'task' as const } : step
    );
    const scouted = { agent: 'bob', step: 'spec', chatId: '' };
    const next = part(2, 'waiting', [], { runs: [scouted] });
    const other = part(1, 'working', [], { runs: [scouted, run] });
    expect(listHolders(next, [next, other], steps)).toEqual([1]);
  });
  it('never stops a request that has started, or one that only reads', () => {
    const begun = part(2, 'waiting', [], { runs: [run] });
    expect(find(begun, part(1, 'working', []))).toEqual([]);
    const spec = part(2, 'waiting', [], { step: 'spec' });
    expect(find(spec, part(1, 'working', []))).toEqual([]);
  });
});
