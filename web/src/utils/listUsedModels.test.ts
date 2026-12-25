import { expect, it } from 'vitest';

import { listUsedModels } from './listUsedModels';

it('joins the ids of one model, and keeps the biggest first', () => {
  const models = [
    { model: 'claude-opus-5-5', tokens: 10 },
    { model: 'claude-haiku-5-5', tokens: 7 },
    { model: 'claude-haiku-5-5-20261001', tokens: 6 },
  ];
  expect(listUsedModels(models)).toEqual([
    { name: 'Haiku 5.5', tokens: 13 },
    { name: 'Opus 5.5', tokens: 10 },
  ]);
});
