import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';
import type { RequestPayload } from '~shared/contract';

const queryKey = ['jobs'];
const EVERY = 1000;
const OUTPUT_EVERY = 250;

export const useScriptsQuery = (project: string) =>
  useQuery({
    queryKey: ['scripts', project],
    queryFn: () => askOffice('listScripts', { project }),
  });

export const useJobsQuery = () =>
  useQuery({
    queryKey,
    queryFn: () => askOffice('listJobs', undefined),
    refetchInterval: ({ state }) =>
      state.data?.some((job) => job.state === 'running') && EVERY,
  });

export const useOutputQuery = (id: string, isRunning: boolean) =>
  useQuery({
    // Its last words come after it ended, so then it is read once more.
    queryKey: ['output', id, isRunning],
    queryFn: () => askOffice('readOutput', { id }),
    placeholderData: (before) => before,
    refetchInterval: isRunning && OUTPUT_EVERY,
  });

type Started = RequestPayload<'startJob'> & { id: string };

/** `onStarted` comes before the list is read again. */
export const useStartJob = (onStarted?: (job: Started) => void) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (job: RequestPayload<'startJob'>) => askOffice('startJob', job),
    onSuccess: ({ id }, job) => {
      onStarted?.({ ...job, id });
      return client.invalidateQueries({ queryKey });
    },
  });
};

export const useStopJob = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => askOffice('stopJob', { id }),
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
};

export const useRemoveJob = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => askOffice('removeJob', { id }),
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
};
