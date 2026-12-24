import { describe, expect, it } from 'vitest';

import { describeFolder } from './describeFolder';

describe('describeFolder', () => {
  it('counts the changed files', () => {
    expect(describeFolder({ branch: 'main', changed: 4, trusted: true })).toBe(
      'On main, 4 changed files'
    );
    expect(describeFolder({ branch: 'main', changed: 1, trusted: true })).toBe(
      'On main, 1 changed file'
    );
  });
  it('says so when nothing changed', () => {
    expect(describeFolder({ branch: 'main', changed: 0, trusted: true })).toBe(
      'On main, nothing changed'
    );
  });
  it('leaves the branch out when there is none', () => {
    expect(describeFolder({ branch: null, changed: 2, trusted: true })).toBe(
      '2 changed files'
    );
  });
  it('does not claim to know a folder you do not trust', () => {
    const nothing = { branch: null, changed: null };
    expect(describeFolder({ ...nothing, trusted: false })).toBe(
      'Not trusted yet'
    );
  });
  it('knows a folder without git', () => {
    expect(describeFolder({ branch: null, changed: null, trusted: true })).toBe(
      'Not using git'
    );
  });
});
