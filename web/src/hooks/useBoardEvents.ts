import { useEffect } from 'react';

import { useQueryClient } from '@tanstack/react-query';

export const useBoardEvents = () => {
  const client = useQueryClient();

  useEffect(
    () =>
      window.office.onBoard((board) => {
        const { project } = board;
        client.setQueryData(['board', project], board);
        client.invalidateQueries({ queryKey: ['boards'] });
        for (const name of ['tickets', 'ticket']) {
          client.invalidateQueries(
            { queryKey: [name, project] },
            // Boards can come faster than the answers, which would never end.
            { cancelRefetch: false }
          );
        }
      }),
    [client]
  );
};
