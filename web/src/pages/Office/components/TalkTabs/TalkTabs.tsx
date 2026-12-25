const TALKS = [
  { id: 'comms', name: 'Live comms' },
  { id: 'chats', name: 'Chats' },
] as const;
export type Talk = (typeof TALKS)[number]['id'];

type Props = {
  talk: Talk;
  isAsking: boolean;
  onTalk: (talk: Talk) => void;
};

export const TalkTabs = ({ talk, isAsking, onTalk }: Props) => (
  <nav className='talk-tabs' aria-label='Comms and chats' title='Ctrl+H'>
    {TALKS.map(({ id, name }) => (
      <button
        key={id}
        type='button'
        aria-current={talk === id && 'true'}
        onClick={() => onTalk(id)}
      >
        {name}
        {id === 'chats' && isAsking && (
          <i className='asks' role='img' aria-label='Claude is waiting' />
        )}
      </button>
    ))}
  </nav>
);
