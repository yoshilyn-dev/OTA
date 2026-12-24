import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';
import { playEvents } from '~/utils/playEvents';
import type {
  OfficeEvent,
  RequestPayload,
  RequestResult,
} from '~shared/contract';

/** Events can arrive before the answer does, so they are kept and added. */
const readChat = async (chatId: string) => {
  const early: OfficeEvent[] = [];
  const stopListening = window.office.onEvent((event) => early.push(event));
  try {
    return playEvents(await askOffice('readChat', { chatId }), early);
  } finally {
    stopListening();
  }
};

const useReadChat = <T>(
  chatId: string | null,
  select: (read: RequestResult['readChat']) => T,
  every?: number
) =>
  useQuery({
    queryKey: ['chat', chatId],
    queryFn: () => readChat(chatId ?? ''),
    enabled: chatId !== null,
    select,
    refetchInterval: every,
  });

/** Everything but the live words, which would redraw the chat on each one. */
const withoutLive = ({ chat }: RequestResult['readChat']) => ({
  ...chat,
  live: '',
});
export const useChatQuery = (chatId: string | null, every?: number) =>
  useReadChat(chatId, withoutLive, every);

const onlyLive = ({ chat }: RequestResult['readChat']) => chat.live;
export const useLiveQuery = (chatId: string | null) =>
  useReadChat(chatId, onlyLive);

const listOfChats = {
  queryKey: ['chats'],
  queryFn: () => askOffice('listChats', undefined),
};
export const useChatsQuery = () => useQuery(listOfChats);

export const useListedChat = (chatId: string | null) =>
  useQuery({
    ...listOfChats,
    staleTime: Number.POSITIVE_INFINITY,
    select: (chats) => chats.find(({ id }) => id === chatId),
  });

export const useOpenChatsQuery = () =>
  useQuery({
    queryKey: ['openChats'],
    queryFn: () => askOffice('openChats', undefined),
  });

export const useCommandsQuery = (project: string, wanted: boolean) =>
  useQuery({
    queryKey: ['commands', project],
    queryFn: () => askOffice('listCommands', { project }),
    enabled: wanted,
    staleTime: 60_000,
  });

const useAccountCheck = () => {
  const client = useQueryClient();
  // Returning the promise would hold back the error until this is done.
  return () => {
    client.invalidateQueries({ queryKey: ['account'] });
  };
};

export const useStartChat = () =>
  useMutation({
    mutationFn: (message: RequestPayload<'startChat'>) =>
      askOffice('startChat', message),
    onError: useAccountCheck(),
  });

export const useSendMessage = () =>
  useMutation({
    mutationFn: (message: RequestPayload<'sendMessage'>) =>
      askOffice('sendMessage', message),
    onError: useAccountCheck(),
  });

export const useSetChatModel = () =>
  useMutation({
    mutationFn: (choice: RequestPayload<'setChatModel'>) =>
      askOffice('setChatModel', choice),
  });

export const useSetChatPlan = () =>
  useMutation({
    mutationFn: (choice: RequestPayload<'setChatPlan'>) =>
      askOffice('setChatPlan', choice),
  });

export const useStopChat = () =>
  useMutation({
    mutationFn: (chatId: string) => askOffice('stopChat', { chatId }),
  });

export const useAnswerAsk = () =>
  useMutation({
    mutationFn: (answer: RequestPayload<'answerAsk'>) =>
      askOffice('answerAsk', answer),
  });
