import { describe, expect, it } from 'vitest';

import { fitHow } from './fitHow';

import type { RequestResult } from '~shared/contract';

const offered: RequestResult['models'] = {
  models: [
    { id: 'haiku', name: 'Haiku 5.5', about: '', efforts: ['low', 'medium'] },
  ],
  start: { model: 'haiku', effort: 'low' },
};

describe('fitHow', () => {
  it('starts with what the main process suggests', () => {
    expect(fitHow(null, offered)).toEqual(offered.start);
  });
  it('keeps the last choice and fits its effort', () => {
    expect(fitHow({ model: 'haiku', effort: 'max' }, offered)).toEqual({
      model: 'haiku',
      effort: 'medium',
    });
  });
  it('drops a model that is gone', () => {
    expect(fitHow({ model: 'old', effort: 'max' }, offered)).toEqual(
      offered.start
    );
  });
});
