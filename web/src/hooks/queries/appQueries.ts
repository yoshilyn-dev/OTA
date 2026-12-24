import { useQuery } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';

export const useAppVersionQuery = () =>
  useQuery({
    queryKey: ['appVersion'],
    queryFn: () => askOffice('appVersion', undefined),
    staleTime: Infinity,
  });
