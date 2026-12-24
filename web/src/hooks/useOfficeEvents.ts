import { useEffect } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { playEvents } from '~/utils/playEvents';
import type { OfficeEvent, RequestResult } from '~shared/contract';

/** What each event makes out of date. Listing projects asks git about each. */
const CHATS = [['chats'], ['openChats'], ['project']];
const EVERYTHING = [...CHATS, ['projects']];
const OUT_OF_DATE: Partial<Record<OfficeEvent['kind'], string[][]>> = {
  started: EVERYTHING,
  ask: CHATS,
  answered: CHATS,
  title: CHATS,
  ended: EVERYTHING,
  closed: EVERYTHING,
};

export const useOfficeEvents = () => {
  const client = useQueryClient();

  useEffect(
    () =>
      window.office.onEvent((event) => {
        client.setQueryData<RequestResult['readChat']>(
          ['chat', event.chatId],
          (read) => read && playEvents(read, [event])
        );
        for (const queryKey of OUT_OF_DATE[event.kind] ?? []) {
          client.invalidateQueries({ queryKey });
        }
      }),
    [client]
  );
};
