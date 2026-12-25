import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';

const EVERY = 3000;

export const useAppVersionQuery = () =>
  useQuery({
    queryKey: ['appVersion'],
    queryFn: () => askOffice('appVersion', undefined),
    refetchInterval: EVERY,
  });

export const useRestart = () =>
  useMutation({ mutationFn: () => askOffice('restart', undefined) });

export const useNoticesQuery = () =>
  useQuery({
    queryKey: ['notices'],
    queryFn: () => askOffice('notices', undefined),
  });

export const useSetNotices = () => {
  const client = useQueryClient();
  return useMutation({
    // One after another, so the last change is also the last to be saved.
    scope: { id: 'setNotices' },
    mutationFn: (on: boolean) => askOffice('setNotices', { on }),
    onSettled: () => client.invalidateQueries({ queryKey: ['notices'] }),
  });
};
