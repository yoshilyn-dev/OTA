import { useQuery } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';
import type { TicketSchema } from '~shared/board';

export const useReplayQuery = (runs: TicketSchema['runs']) => {
  const chatIds = [...new Set(runs.map(({ chatId }) => chatId))];
  return useQuery({
    queryKey: ['replay', chatIds],
    queryFn: () => askOffice('readReplay', { chatIds }),
    // The ticket is done, so nobody says anything new.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });
};
