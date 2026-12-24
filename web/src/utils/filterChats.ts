import type { ChatSummarySchema } from '~shared/contract';

export const filterChats = (
  chats: ChatSummarySchema[],
  find: string,
  project: string
): ChatSummarySchema[] => {
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  return chats.filter((chat) => {
    if (project && chat.project !== project) return false;
    const text =
      `${chat.title}\n${chat.first}\n${chat.projectName}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
};
