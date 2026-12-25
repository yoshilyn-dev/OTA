import { useQuery } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';

export const useUsageQuery = () =>
  useQuery({
    queryKey: ['usage'],
    queryFn: () => askOffice('usage', undefined),
    staleTime: 60_000,
  });
