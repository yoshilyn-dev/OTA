import {
  type MutationState,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';
import { changesStore } from '~/utils/changesStore';
import type { GitDone, GitWork } from '~/utils/describeGitWork';

const keyOf = (project: string) => ['projectChanges', project];

export const useReposQuery = (project: string) =>
  useQuery({
    queryKey: ['repos', project],
    queryFn: () => askOffice('listRepos', { project }),
  });

export const useProjectChangesQuery = (project: string) =>
  useQuery({
    queryKey: keyOf(project),
    queryFn: () => askOffice('projectChanges', { project }),
    gcTime: 0,
  });

export const useGitWork = (project: string) => {
  const client = useQueryClient();
  const queryKey = keyOf(project);
  return useMutation<GitDone, Error, GitWork>({
    mutationKey: queryKey,
    mutationFn: (work) => {
      if (work.kind === 'push') return askOffice('pushProject', { project });
      const { paths, message } = work;
      return askOffice('commitProject', { project, paths, message });
    },
    // Here and not in the page, which may be gone before the commit is done.
    onSuccess: (_, { kind }) => {
      if (kind === 'commit') changesStore.clear(project);
    },
    onSettled: () => {
      // The Projects page counts the changed files too.
      client.invalidateQueries({ queryKey: ['projects'] });
      client.invalidateQueries({ queryKey: ['repos'] });
      client.invalidateQueries({ queryKey: ['project', project] });
      return client.invalidateQueries({ queryKey });
    },
  });
};

/** It goes on when you leave the page, so the page asks for it again. */
export const useLastGitWork = (project: string) =>
  useMutationState({
    filters: { mutationKey: keyOf(project) },
    select: ({ state }) => state as MutationState<GitDone, Error, GitWork>,
  }).at(-1);
