import { memo, useLayoutEffect, useRef, useState } from 'react';

import { Problem } from '~/components/Problem/Problem';
import { useOutputQuery } from '~/hooks/queries/jobQueries';
import { splitLinks } from '~/utils/splitLinks';

/** Being a line or two off still counts as the end. */
const NEAR = 40;

const Line = memo(({ text }: { text: string }) => (
  <span>
    {splitLinks(text).map((piece, index) =>
      index % 2 ? (
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces only have their place
        <a key={index} href={piece} target='_blank' rel='noreferrer'>
          {piece}
        </a>
      ) : (
        piece
      )
    )}
  </span>
));

type Props = { id: string; isRunning: boolean };

export const Output = ({ id, isRunning }: Props) => {
  const { data, ...query } = useOutputQuery(id, isRunning);
  const box = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);

  const goToEnd = () =>
    box.current?.scrollTo({ top: box.current.scrollHeight });
  // biome-ignore lint/correctness/useExhaustiveDependencies: new lines make it longer
  useLayoutEffect(() => {
    if (atEnd) goToEnd();
  }, [data, atEnd]);

  return (
    <div className='job-output'>
      <div
        ref={box}
        role='log'
        aria-label='What it says'
        // It can say something new all the time.
        aria-live='off'
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to be able to scroll it
        tabIndex={0}
        onScroll={({
          currentTarget: { scrollHeight, scrollTop, clientHeight },
        }) => setAtEnd(scrollHeight - scrollTop - clientHeight < NEAR)}
      >
        {query.isError && (
          <Problem text='This could not be read.' error={query.error} />
        )}
        {data && data.dropped > 0 && (
          <p>Only the last 1,000 lines are shown.</p>
        )}
        {data?.lines.length === 0 && (
          <p>{isRunning ? 'It said nothing yet.' : 'It said nothing.'}</p>
        )}
        <pre>
          {data?.lines.map((line, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: counted from the first line ever, so the others stay in place
            <Line key={data.dropped + index} text={line} />
          ))}
        </pre>
      </div>
      {!atEnd && (
        <button
          type='button'
          className='button to-end'
          onClick={() => {
            goToEnd();
            box.current?.focus();
          }}
        >
          Jump to latest
        </button>
      )}
    </div>
  );
};
