import { useDeferredValue, useMemo, useState } from 'react';

import { Days } from './components/Days/Days';

import { Picker } from '~/components/Picker/Picker';
import { Problem } from '~/components/Problem/Problem';
import { useChatsQuery } from '~/hooks/queries/chatQueries';
import { filterChats } from '~/utils/filterChats';
import type { ChatSummarySchema } from '~shared/contract';

const NO_CHATS: ChatSummarySchema[] = [];

const countChats = (count: number) => `${count} chat${count === 1 ? '' : 's'}`;

type Props = {
  hidden: boolean;
  selected: string | null;
  onOpen: (project: string, chatId: string) => void;
};

export const History = ({ hidden, selected, onOpen }: Props) => {
  const { data: chats = NO_CHATS, ...query } = useChatsQuery();
  const [find, setFind] = useState('');
  const [project, setProject] = useState('');
  const shownFind = useDeferredValue(find);

  const options = useMemo(() => {
    const projects = Map.groupBy(chats, (chat) => chat.project);
    const named = [...projects].map(([path, [first, ...others]]) => ({
      value: path,
      name: first?.projectName ?? path,
      about: `${path}, ${countChats(others.length + 1)}`,
    }));
    return [
      { value: '', name: 'Every project', about: countChats(chats.length) },
      ...named.toSorted((a, b) => a.name.localeCompare(b.name)),
    ];
  }, [chats]);
  const found = useMemo(
    () => filterChats(chats, shownFind, project),
    [chats, shownFind, project]
  );

  return (
    <section className='history' aria-label='History' hidden={hidden}>
      <div className='filters'>
        <input
          type='search'
          placeholder='Search your chats'
          aria-label='Search your chats'
          value={find}
          onChange={(event) => setFind(event.target.value)}
        />
        <Picker
          label='Project'
          onBoard
          value={project}
          options={options}
          onChange={setProject}
        />
      </div>
      {query.isPending && <p>Looking for your chats.</p>}
      {query.isError && (
        <Problem
          text='Your chats could not be listed.'
          error={query.error}
          onRetry={query.refetch}
        />
      )}
      {query.isSuccess && !found.length && (
        <p>
          {chats.length
            ? 'No chat matches that. Try another word or another project.'
            : 'Your chats will be here once you have talked to Claude.'}
        </p>
      )}
      {found.length > 0 && (
        <Days
          key={`${shownFind}\n${project}`}
          chats={found}
          selected={selected}
          onOpen={onOpen}
        />
      )}
    </section>
  );
};
