import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

import { useLoadedTickets, useTicketQuery } from '~/hooks/queries/boardQueries';
import { useChatsQuery } from '~/hooks/queries/chatQueries';
import { useJobsQuery } from '~/hooks/queries/jobQueries';
import { useProjectsQuery } from '~/hooks/queries/projectQueries';
import { type JumpRow, listJumps } from '~/utils/listJumps';
import { readTicketNumber } from '~/utils/readTicketNumber';

type Props<T extends string> = {
  project: string | undefined;
  pages: readonly { id: T; name: string }[];
  onOpen: (row: JumpRow<T>) => void;
  onClose: () => void;
};

export const Jump = <T extends string>({
  project,
  pages,
  onOpen,
  onClose,
}: Props<T>) => {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const loaded = useLoadedTickets(project);
  const { data: chats = [] } = useChatsQuery();
  const { data: projects = [] } = useProjectsQuery();
  const { data: jobs = [] } = useJobsQuery();
  const [find, setFind] = useState('');
  const [active, setActive] = useState<string | null>(null);

  const number = readTicketNumber(find);
  const { data: typed, error } = useTicketQuery(project, number);
  const isLooking =
    project !== undefined &&
    number !== undefined &&
    typed === undefined &&
    !error;
  // First, or tickets with a longer number could push it off the list.
  const all = typed ? [typed, ...loaded] : loaded;
  const tickets = [...new Map(all.map((each) => [each.id, each])).values()];
  const rows = listJumps({ tickets, chats, projects, jobs, pages }, find);
  // By its key, so a row that comes in above does not move the highlight.
  const at = Math.max(
    0,
    rows.findIndex(({ key }) => key === active)
  );

  useEffect(() => dialog.current?.showModal(), []);

  const moveTo = (index: number) => {
    const next = (index + rows.length) % rows.length;
    setActive(rows[next]?.key ?? null);
    document
      .getElementById(`${id}-${next}`)
      ?.scrollIntoView({ block: 'nearest' });
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    // What is behind this window listens for keys too.
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    const moves: Record<string, () => void> = {
      ArrowDown: () => rows.length && moveTo(at + 1),
      ArrowUp: () => rows.length && moveTo(at - 1),
      Enter: () => {
        const row = rows[at];
        if (row && !event.repeat) onOpen(row);
      },
    };
    const move = moves[event.key];
    if (!move) return;
    // Enter would also press the button that gets the focus back.
    event.preventDefault();
    move();
  };
  const handleMouseDown = (event: MouseEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    if (event.target === dialog.current) onClose();
  };

  return (
    <dialog
      ref={dialog}
      className='jump'
      aria-label='Jump to anything'
      onClose={onClose}
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
    >
      <input
        type='text'
        role='combobox'
        placeholder='Type a ticket, chat, project, command or page'
        aria-label='Jump to'
        aria-expanded={rows.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={rows.length ? `${id}-${at}` : undefined}
        autoComplete='off'
        spellCheck={false}
        value={find}
        onChange={({ target }) => {
          setFind(target.value);
          setActive(null);
          document.getElementById(`${id}-list`)?.scrollTo({ top: 0 });
        }}
      />
      <div id={`${id}-list`} role='listbox' aria-label='Found'>
        {rows.map((row, index) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the field keeps the focus and takes the keyboard
          // biome-ignore lint/a11y/useFocusableInteractive: the field points here with aria-activedescendant
          <div
            key={row.key}
            id={`${id}-${index}`}
            role='option'
            aria-selected={index === at}
            onClick={() => onOpen(row)}
          >
            <span>{row.name}</span>
            <small>{row.kind}</small>
          </div>
        ))}
      </div>
      {!rows.length && !isLooking && <p role='status'>Nothing found.</p>}
    </dialog>
  );
};
