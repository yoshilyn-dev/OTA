import { describe, expect, it } from 'vitest';

import { describeGitWork, type GitWork } from './describeGitWork';

const commit: GitWork = { kind: 'commit', paths: ['a.ts'], message: 'Add a' };
const push: GitWork = { kind: 'push' };

describe('describeGitWork', () => {
  it('says what is going on', () => {
    expect(describeGitWork({ status: 'pending', variables: commit })).toBe(
      'Committing.'
    );
    expect(describeGitWork({ status: 'pending', variables: push })).toBe(
      'Pushing.'
    );
  });
  it('shows the short hash or the branch once it is done', () => {
    const data = { commit: '0123456789abcdef0123456789abcdef01234567' };
    expect(
      describeGitWork({ status: 'success', variables: commit, data })
    ).toBe('Committed 0123456.');
    expect(
      describeGitWork({
        status: 'success',
        variables: push,
        data: { branch: 'fix/cart' },
      })
    ).toBe('Pushed fix/cart.');
  });
  it('leaves a failure to the message from git', () => {
    expect(describeGitWork({ status: 'error', variables: push })).toBe('');
  });
});
