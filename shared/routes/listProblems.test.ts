import { describe, expect, it } from 'vitest';

import type { RouteSchema, WireSchema } from '../board';
import { USUAL_STEPS } from '../steps';

import { createWire } from './createWire';
import { listProblems } from './listProblems';

type Drawn = [string, string, WireSchema['when']?];
const steps = USUAL_STEPS;
const list = (ids: string[], ...wires: Drawn[]) => {
  const route: Pick<RouteSchema, 'blocks' | 'wires'> = {
    blocks: ids.map((id) => {
      const [step = '', agent = ''] = id.split('/');
      return { step, agent };
    }),
    wires: wires.map(([from, to, when]) =>
      createWire({ from, to, when }, steps)
    ),
  };
  return listProblems(route, steps);
};

describe('listProblems', () => {
  it('finds nothing wrong with a whole route', () => {
    const wires: Drawn[] = [
      ['start', 'doing/bob'],
      ['doing/bob', 'review/dan'],
      ['review/dan', 'done'],
      ['review/dan', 'doing/bob', 'failed'],
    ];
    expect(list(['doing/bob', 'review/dan'], ...wires)).toEqual([]);
  });
  it('says what is missing', () => {
    expect(list([])).toEqual(['Nobody works on this route yet.']);
    expect(list(['doing/bob'])).toEqual([
      'Draw a wire from You to whoever starts.',
    ]);
    const wires: Drawn[] = [['start', 'doing/bob']];
    expect(list(['doing/bob', 'review/dan'], ...wires)).toEqual([
      'Nothing leads to Dan.',
      'Bob has no way to Done.',
      'Dan has no way to Done.',
    ]);
  });
  it('does not count “sent back” as a way to Done', () => {
    const wires: Drawn[] = [
      ['start', 'review/dan'],
      ['review/dan', 'doing/bob', 'failed'],
      ['doing/bob', 'done'],
    ];
    expect(list(['doing/bob', 'review/dan'], ...wires)).toEqual([
      'Dan has no way to Done.',
    ]);
  });
  it('finds a circle and a lost end that came from the file', () => {
    const circle: Drawn[] = [
      ['start', 'doing/bob'],
      ['doing/bob', 'review/dan'],
      ['review/dan', 'doing/bob'],
      ['review/dan', 'done'],
    ];
    const [problem] = list(['doing/bob', 'review/dan'], ...circle);
    expect(problem).toContain('circle');
    expect(list(['doing/bob'], ...circle)).toEqual([
      'A wire leads to somebody who is not on this route.',
    ]);
  });
});
