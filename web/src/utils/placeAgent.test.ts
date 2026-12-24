import { describe, expect, it } from 'vitest';

import { placeAgent } from './placeAgent';

import type { FlowSchema } from '~shared/board';

const flow: FlowSchema = {
  places: [
    { agent: 'backend', step: 'doing' },
    { agent: 'frontend', step: 'doing' },
  ],
  mascots: { backend: 'builder' },
  share: 'split',
  askAfter: [],
  rounds: 3,
  atOnce: 2,
  pauseAt: 80,
  bring: [],
};

describe('placeAgent', () => {
  it('moves an agent to another step, behind who is there', () => {
    expect(placeAgent(flow, 'backend', 'doing').places).toEqual([
      { agent: 'frontend', step: 'doing' },
      { agent: 'backend', step: 'doing' },
    ]);
    expect(placeAgent(flow, 'backend', 'review').places[1]).toEqual({
      agent: 'backend',
      step: 'review',
    });
  });
  it('puts it on the bench', () => {
    const { places, ...rest } = placeAgent(flow, 'backend', null);
    expect(places).toEqual([{ agent: 'frontend', step: 'doing' }]);
    expect(rest).toEqual({ ...flow, places: undefined });
  });
  it('gives somebody from the bench a step', () => {
    expect(placeAgent(flow, 'reader', 'spec').places).toHaveLength(3);
  });
});
