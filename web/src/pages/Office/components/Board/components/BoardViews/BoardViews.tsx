const VIEWS = [
  { id: 'open', name: 'Open' },
  { id: 'done', name: 'Done' },
] as const;
export type BoardView = (typeof VIEWS)[number]['id'];

type Props = {
  view: BoardView;
  counts: Record<BoardView, number>;
  onView: (view: BoardView) => void;
};

export const BoardViews = ({ view, counts, onView }: Props) => (
  <nav className='board-views' aria-label='Tickets'>
    {VIEWS.map(({ id, name }) => (
      <button
        key={id}
        type='button'
        aria-current={view === id && 'true'}
        onClick={() => onView(id)}
      >
        {name} <span className='count'>{counts[id]}</span>
      </button>
    ))}
  </nav>
);
