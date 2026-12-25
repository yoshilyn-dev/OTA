import type { RequestPayload, RequestResult } from '~shared/contract';

const SHORT_HASH = 7;

export type GitWork =
  | ({ kind: 'commit' } & Pick<
      RequestPayload<'commitProject'>,
      'paths' | 'message'
    >)
  | { kind: 'push' };

export type GitDone = RequestResult['commitProject' | 'pushProject'];

type Props = {
  status: 'idle' | 'pending' | 'success' | 'error';
  variables?: GitWork;
  data?: GitDone;
};

/** Empty when it failed, because then git says what went wrong. */
export const describeGitWork = ({ status, variables, data }: Props): string => {
  if (status === 'pending') {
    return variables?.kind === 'push' ? 'Pushing.' : 'Committing.';
  }
  if (status !== 'success' || !data) return '';
  return 'commit' in data
    ? `Committed ${data.commit.slice(0, SHORT_HASH)}.`
    : `Pushed ${data.branch}.`;
};
