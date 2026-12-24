import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';

export const useAccountQuery = () =>
  useQuery({
    queryKey: ['account'],
    queryFn: () => askOffice('account', undefined),
    staleTime: Infinity,
  });

export const useSignIn = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => askOffice('signIn', undefined),
    onSuccess: () => client.invalidateQueries(),
  });
};

export const useModelsQuery = () =>
  useQuery({
    queryKey: ['models'],
    queryFn: () => askOffice('models', undefined),
    staleTime: Infinity,
  });
