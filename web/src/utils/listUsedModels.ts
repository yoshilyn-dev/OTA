import { nameModel } from './nameModel';

import type { UsageSchema } from '~shared/contract';

/** One model can have two ids, with and without a date. */
export const listUsedModels = (models: UsageSchema['models']) => {
  const all = new Map<string, number>();
  for (const { model, tokens } of models) {
    const name = nameModel(model);
    all.set(name, (all.get(name) ?? 0) + tokens);
  }
  return [...all]
    .map(([name, tokens]) => ({ name, tokens }))
    .sort((a, b) => b.tokens - a.tokens);
};
