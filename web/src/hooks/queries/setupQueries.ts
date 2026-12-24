import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';
import type { FlowSchema, SetupSchema } from '~shared/board';
import type { RequestPayload } from '~shared/contract';

export const useSetupQuery = (project: string) =>
  useQuery({
    queryKey: ['setup', project],
    queryFn: () => askOffice('readSetup', { project }),
  });

export const useSaveFlow = (project: string) => {
  const client = useQueryClient();
  const queryKey = ['setup', project];
  const mutationKey = ['saveFlow', project];
  return useMutation({
    mutationKey,
    // One after another, so the last change is also the last to be saved.
    scope: { id: mutationKey.join() },
    mutationFn: (flow: FlowSchema) => askOffice('saveFlow', { project, flow }),
    onMutate: async (flow) => {
      await client.cancelQueries({ queryKey });
      const before = client.getQueryData<SetupSchema>(queryKey);
      client.setQueryData<SetupSchema>(
        queryKey,
        (setup) => setup && { ...setup, flow }
      );
      return { before };
    },
    onError: (_error, _flow, context) => {
      if (client.isMutating({ mutationKey }) > 1) return;
      client.setQueryData(queryKey, context?.before);
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey }) > 1) return;
      return client.invalidateQueries({ queryKey });
    },
  });
};

export const useFlowError = (project: string) =>
  useMutationState({
    filters: { mutationKey: ['saveFlow', project] },
    select: ({ state }) => state.error,
  }).at(-1) ?? null;

const useSetupChange = <T extends { project: string }>(
  mutationFn: (payload: T) => Promise<unknown>
) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (_, { project }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['setup', project] }),
        client.invalidateQueries({ queryKey: ['board', project] }),
      ]),
  });
};

export const useSaveAgent = () =>
  useSetupChange((payload: RequestPayload<'saveAgent'>) =>
    askOffice('saveAgent', payload)
  );

export const useDeleteAgent = () =>
  useSetupChange((payload: RequestPayload<'deleteAgent'>) =>
    askOffice('deleteAgent', payload)
  );

export const useStartTeam = () =>
  useSetupChange((payload: RequestPayload<'startTeam'>) =>
    askOffice('startTeam', payload)
  );
