import { useEffect, useRef, useState } from 'react';

import type { BoardTicket } from '~/utils/findTicketOf';
import { isNewlyDone } from '~/utils/isNewlyDone';

const CHEER_FOR = 3000;

export const useCheer = (tickets: BoardTicket[]) => {
  const before = useRef(tickets);
  const [cheering, setCheering] = useState(false);

  useEffect(() => {
    if (isNewlyDone(before.current, tickets)) setCheering(true);
    before.current = tickets;
  }, [tickets]);

  useEffect(() => {
    if (!cheering) return;
    const timer = setTimeout(() => setCheering(false), CHEER_FOR);
    return () => clearTimeout(timer);
  }, [cheering]);

  return cheering;
};
