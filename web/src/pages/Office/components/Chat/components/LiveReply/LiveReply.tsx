import { Markdown } from '~/components/Markdown/Markdown';
import { useLiveQuery } from '~/hooks/queries/chatQueries';

export const LiveReply = ({ chatId }: { chatId: string }) => {
  const { data: text } = useLiveQuery(chatId);
  if (!text) return null;
  return (
    // The finished message is read out, not every word on the way there.
    <div aria-live='off'>
      <Markdown text={text} live />
    </div>
  );
};
