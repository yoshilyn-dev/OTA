import { type ReactNode, useState } from 'react';

import { Problem } from '~/components/Problem/Problem';
import { useStepTicketsQuery } from '~/hooks/queries/boardQueries';
import type { LoadedBoard } from '~/utils/addTickets';
import type { BoardTicket } from '~/utils/findTicketOf';
import { joinPages } from '~/utils/joinPages';
import { PAGE_SIZE } from '~shared/pageSize';

type Props = {
  project: string;
  step: LoadedBoard['steps'][number];
  /** The first pages of all steps. */
  onBoard: BoardTicket[];
  renderTicket: (ticket: BoardTicket) => ReactNode;
};

export const StepTickets = ({
  project,
  step,
  onBoard,
  renderTicket,
}: Props) => {
  const { id, tickets: first, more } = step;
  const [pages, setPages] = useState(1);
  // The board brings the first page of every step but Done.
  const wanted = more && pages * PAGE_SIZE > first.length;
  const { data, isPlaceholderData, error, refetch } = useStepTicketsQuery(
    project,
    id,
    pages,
    wanted
  );
  const loaded = wanted ? data : undefined;
  const isLoading = wanted && (!data || isPlaceholderData);
  const shown = joinPages(first, loaded?.tickets ?? [], onBoard);
  const hasMore = loaded?.more ?? more;

  return (
    <>
      <ul>{shown.map(renderTicket)}</ul>
      {wanted && error && (
        <Problem
          text='The next tickets could not be loaded.'
          error={error}
          onRetry={refetch}
        />
      )}
      {hasMore && shown.length > 0 && !(wanted && error) && (
        <button
          type='button'
          className='show-more'
          onClick={() => !isLoading && setPages(pages + 1)}
        >
          Show more
        </button>
      )}
    </>
  );
};
