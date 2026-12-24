import type { EffortSchema } from '~shared/contract';

export const EFFORT_TEXT: Record<
  EffortSchema,
  { name: string; about: string }
> = {
  low: { name: 'Low', about: 'Quick answers. Lightest on your limit.' },
  medium: { name: 'Medium', about: 'A good balance for most work.' },
  high: { name: 'High', about: 'Thinks longer about the hard parts.' },
  xhigh: { name: 'Extra high', about: 'For work that keeps going wrong.' },
  max: { name: 'Max', about: 'Thinks the longest. Uses your limit fastest.' },
};
