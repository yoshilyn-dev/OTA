import { describe, expect, it } from 'vitest';

import { groupSteps, type StepItem } from './groupSteps';

const step = (id: string): StepItem => ({
  id,
  kind: 'step',
  label: 'Read',
  detail: 'src/app.ts',
  state: 'done',
});

describe('groupSteps', () => {
  it('groups steps until something else is said', () => {
    const rows = groupSteps([
      { id: '1', kind: 'you', text: 'Hi', images: 0 },
      step('2'),
      step('3'),
      { id: '4', kind: 'claude', text: 'Done' },
      step('5'),
    ]);
    expect(
      rows.map((row) =>
        row.kind === 'steps' ? row.steps.map(({ id }) => id) : row.id
      )
    ).toEqual(['1', ['2', '3'], '4', ['5']]);
  });
  it('keeps the name of a group while it grows', () => {
    expect(groupSteps([step('2'), step('3')])[0]?.id).toBe('2');
  });
});
