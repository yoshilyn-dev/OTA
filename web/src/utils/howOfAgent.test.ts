import { describe, expect, it } from 'vitest';

import { howOfAgent } from './howOfAgent';

import type { ModelSchema } from '~shared/contract';

const model = (id: string, efforts: ModelSchema['efforts']): ModelSchema => ({
  id,
  name: id,
  about: '',
  efforts,
});
const models = [
  model('sonnet', ['low', 'medium', 'high']),
  model('opus', ['low', 'medium', 'high', 'xhigh', 'max']),
];
const usual = { model: 'opus', effort: 'max' } as const;

describe('howOfAgent', () => {
  it('uses what the agent says', () => {
    const agent = { model: 'sonnet', effort: 'low' } as const;
    expect(howOfAgent(agent, usual, models)).toEqual(agent);
  });
  it('fills in what it leaves open', () => {
    expect(
      howOfAgent({ model: 'inherit', effort: null }, usual, models)
    ).toEqual(usual);
    expect(howOfAgent(undefined, usual, models)).toEqual(usual);
  });
  it('never asks for more than the model supports', () => {
    expect(
      howOfAgent({ model: 'sonnet', effort: null }, usual, models)
    ).toEqual({ model: 'sonnet', effort: 'high' });
  });
  it('keeps a model that is not on the list', () => {
    expect(
      howOfAgent({ model: 'claude-x', effort: 'high' }, usual, models)
    ).toEqual({ model: 'claude-x', effort: 'high' });
  });
});
