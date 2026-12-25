import { describe, expect, it } from 'vitest';

import { fitTicketHow } from './fitTicketHow';

import type { ModelSchema } from '~shared/contract';

const model = (id: string, efforts: ModelSchema['efforts']): ModelSchema => ({
  ...{ id, name: id, about: '', efforts },
});
const models = [model('sonnet', ['low', 'medium', 'high']), model('haiku', [])];

describe('fitTicketHow', () => {
  it('leaves open what you did not choose', () => {
    const own = { model: null, effort: null };
    expect(fitTicketHow(own, models)).toEqual(own);
    const effortOnly = { model: null, effort: 'max' } as const;
    expect(fitTicketHow(effortOnly, models)).toEqual(effortOnly);
    const modelOnly = { model: 'sonnet', effort: null };
    expect(fitTicketHow(modelOnly, models)).toEqual(modelOnly);
  });
  it('never asks for more than the model supports', () => {
    expect(fitTicketHow({ model: 'sonnet', effort: 'max' }, models)).toEqual({
      model: 'sonnet',
      effort: 'high',
    });
    expect(fitTicketHow({ model: 'haiku', effort: 'low' }, models)).toEqual({
      model: 'haiku',
      effort: null,
    });
  });
  it('drops a model that is gone', () => {
    expect(fitTicketHow({ model: 'old', effort: 'low' }, models)).toEqual({
      model: null,
      effort: 'low',
    });
  });
});
