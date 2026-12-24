import { describe, expect, it } from 'vitest';

import { askToGo } from './askToGo';

import type { StepSchema } from '~shared/board';
import { USUAL_STEPS } from '~shared/steps';

const steps: StepSchema[] = [
  ...USUAL_STEPS,
  { id: 'commit', name: 'Commit', kind: 'commit', share: 'split' },
];
const ticket = (id: number, next: string | null, step = 'spec') => ({
  id,
  next,
  step,
  state: 'yours' as const,
});
const ask = (next: string | null) => askToGo(ticket(12, next), [], steps);

describe('askToGo', () => {
  it('names who is next', () => {
    expect(ask('todo/project-manager')).toBe(
      'Hand ticket 12 to Project manager?'
    );
    expect(ask('commit/delivery-guy')).toBe(
      'Let Delivery guy commit ticket 12?'
    );
    expect(ask('doing/')).toBe('Hand ticket 12 to whoever is free?');
    expect(ask('done')).toBe('Finish ticket 12?');
    expect(ask(null)).toBe('Go on with ticket 12?');
  });
  it('names all parts of a split, because they go on together', () => {
    const first = ticket(12, 'doing/backend', 'todo');
    const wait = (id: number, next: string) => ({
      ...ticket(id, next, 'todo'),
      state: 'ready' as const,
    });
    const together = [first, wait(13, 'doing/frontend'), wait(14, 'done')];
    expect(askToGo(first, together, steps)).toBe(
      'Hand tickets 12 and 13 to Backend and Frontend?'
    );
  });
});
