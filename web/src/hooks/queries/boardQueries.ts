import { useMutation, useQuery } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';
import type { BoardSchema } from '~shared/board';
import type { RequestPayload } from '~shared/contract';

export const useBoardsQuery = () =>
  useQuery({
    queryKey: ['boards'],
    queryFn: () => askOffice('listBoards', undefined),
  });

/** A board that is sent while this one is on its way is the newer one. */
const readBoard = async (project: string) => {
  let newer: BoardSchema | undefined;
  const stopListening = window.office.onBoard((board) => {
    if (board.project === project) newer = board;
  });
  try {
    const board = await askOffice('readBoard', { project });
    return newer ?? board;
  } finally {
    stopListening();
  }
};

export const useBoardQuery = (project: string) =>
  useQuery({
    queryKey: ['board', project],
    queryFn: () => readBoard(project),
  });

export const useTicketChangesQuery = (project: string, ticket: number) =>
  useQuery({
    queryKey: ['ticketChanges', project, ticket],
    queryFn: () => askOffice('ticketChanges', { project, ticket }),
    gcTime: 0,
  });

export const usePauseBoard = () =>
  useMutation({
    mutationFn: (choice: RequestPayload<'pauseBoard'>) =>
      askOffice('pauseBoard', choice),
  });

export const useContinueBoard = () =>
  useMutation({
    mutationFn: (board: RequestPayload<'continueBoard'>) =>
      askOffice('continueBoard', board),
  });

export const useCreateTicket = () =>
  useMutation({
    mutationFn: (request: RequestPayload<'createTicket'>) =>
      askOffice('createTicket', request),
  });

export const useMessageTicket = () =>
  useMutation({
    mutationFn: (message: RequestPayload<'messageTicket'>) =>
      askOffice('messageTicket', message),
  });

type TicketAction =
  'passTicket' | 'retryTicket' | 'stopTicket' | 'mergeTicket' | 'discardTicket';

export const useTicketAction = (project: string, onDone: () => void) =>
  useMutation({
    mutationFn: ({
      action,
      ticket,
    }: {
      action: TicketAction;
      ticket: number;
    }) => askOffice(action, { project, ticket }),
    onSuccess: onDone,
  });
