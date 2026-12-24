import { useEffect, useRef } from 'react';

import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import { useChatsQuery, useOpenChatsQuery } from '~/hooks/queries/chatQueries';
import {
  useProjectQuery,
  useRemoveProject,
  useTrustProject,
} from '~/hooks/queries/projectQueries';
import { choosePose } from '~/utils/choosePose';
import { describeFolder } from '~/utils/describeFolder';
import { isSameFolder } from '~/utils/isSameFolder';
import { nameDay } from '~/utils/nameDay';
import { nameFolder } from '~/utils/nameFolder';

const RECENT = 5;
const DOING = {
  ask: 'Waiting for your answer',
  work: 'Working',
  idle: 'Ready for more',
};

type Props = {
  path: string;
  onChat: (project: string, chatId: string | null) => void;
  onRemoved: () => void;
};

export const ProjectDetail = ({ path, onChat, onRemoved }: Props) => {
  const project = useProjectQuery(path);
  const openChats = useOpenChatsQuery();
  const chats = useChatsQuery();
  const remove = useRemoveProject();
  const trust = useTrustProject();
  const heading = useRef<HTMLHeadingElement>(null);
  const now = Date.now();

  useEffect(() => heading.current?.focus(), []);

  const isHere = (chat: { project: string }) =>
    isSameFolder(path, chat.project);
  const open = openChats.data?.filter(isHere) ?? [];
  const recent = (chats.data ?? [])
    .filter(isHere)
    .filter(({ id }) => !open.some((chat) => chat.id === id))
    .toSorted((a, b) => b.lastUsed - a.lastUsed)
    .slice(0, RECENT);
  const { data } = project;
  const day = data?.lastUsed && nameDay(data.lastUsed, now, 'short');
  const lastUsed = day
    ? `Last used ${/\d/.test(day) ? day : day.toLowerCase()}.`
    : '';

  return (
    <section className='detail'>
      <h2 ref={heading} tabIndex={-1}>
        {data?.name ?? nameFolder(path)}
      </h2>
      <p className='path'>{path}</p>
      {data && <p>{`${describeFolder(data)}. ${lastUsed}`}</p>}
      {project.isError ? (
        <Problem
          text='This folder could not be opened.'
          error={project.error}
          onRetry={project.refetch}
        />
      ) : data?.trusted === false ? (
        <div className='trust'>
          <h3>Do you trust this folder?</h3>
          <p>
            Settings inside it can run commands without asking you. Say yes only
            if you know who made these files.
          </p>
          <button
            type='button'
            className='button'
            disabled={trust.isPending}
            onClick={() =>
              trust.mutate(path, {
                onSuccess: () => heading.current?.focus(),
              })
            }
          >
            Yes, I trust it
          </button>
          {trust.isError && (
            <Problem text='That could not be saved.' error={trust.error} />
          )}
        </div>
      ) : (
        <button
          type='button'
          className='button'
          onClick={() => onChat(path, null)}
        >
          Work in this folder
        </button>
      )}

      {open.length > 0 && (
        <>
          <h3>Open now</h3>
          <ul className='open-chats'>
            {open.map((chat) => (
              <li key={chat.id}>
                <button type='button' onClick={() => onChat(path, chat.id)}>
                  <Mascot name='claude' pose={choosePose([chat])} scale={1} />
                  <b>{chat.title || 'New chat'}</b>
                  <small>{DOING[choosePose([chat])]}</small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {recent.length > 0 && (
        <>
          <h3>Recent chats</h3>
          <ul className='links'>
            {recent.map(({ id, title, first, lastUsed }) => (
              <li key={id}>
                <button type='button' onClick={() => onChat(path, id)}>
                  <span>{title || first}</span>
                  <small>{nameDay(lastUsed, now, 'short')}</small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {data && (
        <>
          <h3>In this folder</h3>
          {data.entries.length ? (
            <ul className='tree'>
              {data.entries.map((entry) => (
                <li key={entry} className={entry.endsWith('/') ? 'folder' : ''}>
                  {entry}
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing yet.</p>
          )}
        </>
      )}

      <div className='remove'>
        <button
          type='button'
          className='button line'
          disabled={remove.isPending}
          onClick={() => remove.mutate(path, { onSuccess: onRemoved })}
        >
          Take off this list
        </button>
        <small>The folder and its files stay as they are.</small>
      </div>
      {remove.isError && (
        <Problem
          text='It could not be taken off the list.'
          error={remove.error}
        />
      )}
    </section>
  );
};
