import { describe, expect, it } from 'vitest';

import { pickChanges } from './pickChanges';

import type { AgentFormSchema } from '~shared/board';

const agent: AgentFormSchema = {
  name: 'backend',
  model: 'sonnet',
  effort: null,
  may: ['read', 'edit'],
  skills: [],
  reads: ['AGENTS.md'],
  job: 'Build it.',
};

describe('pickChanges', () => {
  it('finds nothing in a form nobody changed', () => {
    expect(pickChanges({ ...agent }, agent)).toBeNull();
    expect(pickChanges({}, agent)).toBeNull();
  });
  it('does not mind the order of a list', () => {
    expect(pickChanges({ may: ['edit', 'read'] }, agent)).toBeNull();
  });
  it('keeps only what is different', () => {
    const changes: Partial<AgentFormSchema> = {
      name: '',
      model: 'inherit',
      effort: 'low',
      may: ['read', 'run'],
      skills: ['x'],
      reads: [],
      job: '',
    };
    expect(pickChanges({ ...agent, ...changes }, agent)).toEqual(changes);
    expect(pickChanges({ ...agent, reads: [] }, agent)).toEqual({ reads: [] });
  });
  it('drops a change the file has by now', () => {
    const changes = { model: 'haiku', job: 'Build it well.' };
    expect(pickChanges(changes, { ...agent, model: 'haiku' })).toEqual({
      job: 'Build it well.',
    });
  });
});
