import { useMutation, useQuery } from '@tanstack/react-query';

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
