import type { Pose } from '~/constants/mascots';
import type { OpenChatSchema } from '~shared/contract';

export const choosePose = (
  chats: Pick<OpenChatSchema, 'asking' | 'busy'>[]
): Extract<Pose, 'ask' | 'work' | 'idle'> => {
  if (chats.some(({ asking }) => asking)) return 'ask';
  return chats.some(({ busy }) => busy) ? 'work' : 'idle';
};
