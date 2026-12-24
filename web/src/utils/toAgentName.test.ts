import { describe, expect, it } from 'vitest';

import { toAgentName } from './toAgentName';

import { nameAgent } from '~shared/nameAgent';

describe('toAgentName', () => {
  it('uses small letters and dashes', () => {
    expect(toAgentName('Project manager')).toBe('project-manager');
    expect(toAgentName('  QA & Tests! ')).toBe('qa-tests');
  });
  it('keeps the letter under an accent', () => {
    expect(toAgentName('Übersetzer Zoë')).toBe('ubersetzer-zoe');
  });
  it('is empty when there is nothing to use', () => {
    expect(toAgentName(' ?! ')).toBe('');
  });
  it('is never too long and never ends in a dash', () => {
    expect(toAgentName('a'.repeat(80))).toHaveLength(60);
    expect(toAgentName(`${'a'.repeat(59)} b`)).toBe('a'.repeat(59));
  });
  it('can be read back', () => {
    expect(toAgentName(nameAgent('project-manager'))).toBe('project-manager');
  });
});
