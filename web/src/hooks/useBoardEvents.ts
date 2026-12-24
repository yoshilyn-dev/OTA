import { useEffect } from 'react';

import { useQueryClient } from '@tanstack/react-query';

export const useBoardEvents = () => {
  const client = useQueryClient();

  useEffect(
    () =>
      window.office.onBoard((board) => {
        client.setQueryData(['board', board.project], board);
        client.invalidateQueries({ queryKey: ['boards'] });
      }),
    [client]
  );
};
