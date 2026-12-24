import {
  type MouseEvent,
  memo,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Message } from '../Message/Message';
import { Steps } from '../Steps/Steps';

import { Markdown } from '~/components/Markdown/Markdown';
import { useOnScreen } from '~/hooks/useOnScreen';
import { type FeedRow, groupSteps } from '~/utils/groupSteps';
import { isNearEnd } from '~/utils/isNearEnd';
import type { ChatItem } from '~shared/contract';

const AT_ONCE = 20;

const Row = memo(({ row }: { row: FeedRow }) => {
  switch (row.kind) {
    case 'you':
      return <Message text={row.text} images={row.images} />;
    case 'claude':
      return <Markdown text={row.text} />;
    case 'steps':
      return <Steps steps={row.steps} />;
    case 'note':
      return <p className='note'>{row.text}</p>;
  }
});

type Props = {
  items: ChatItem[];
  label?: string;
  sent: number;
  children: ReactNode;
};

export const Feed = ({ items, label = 'Chat', sent, children }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const atEnd = useOnScreen(box, end);
  const rows = useMemo(() => groupSteps(items), [items]);
  const [skipped, setSkipped] = useState(() =>
    Math.max(0, rows.length - AT_ONCE)
  );
  const showOlder = () => {
    if (!skipped || !box.current || !isNearEnd(box.current)) return;
    setSkipped(Math.max(0, skipped - AT_ONCE));
  };
  useEffect(showOlder, [skipped]);

  const goToEnd = () => box.current?.scrollTo({ top: 0 });
  useEffect(() => {
    if (sent) box.current?.scrollTo({ top: 0 });
  }, [sent]);

  /** The box counts from its bottom, so what you open would grow upwards. */
  const holdStill = ({ target }: MouseEvent) => {
    const opener = (target as Element).closest('.row [aria-expanded]');
    const row = opener?.closest('.row');
    if (!row) return;
    const { top } = row.getBoundingClientRect();
    requestAnimationFrame(() => {
      box.current?.scrollBy(0, row.getBoundingClientRect().top - top);
      if (opener?.ariaExpanded === 'false') {
        opener.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  return (
    <div className='feed'>
      <div
        ref={box}
        className='feed-scroll'
        role='log'
        aria-label={label}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to be able to scroll it
        tabIndex={0}
        onClickCapture={holdStill}
        onScroll={showOlder}
      >
        <div className='feed-rows'>
          {rows.slice(skipped).map((row) => (
            <div key={row.id} className='row'>
              <Row row={row} />
            </div>
          ))}
          {children}
          <div ref={end} />
        </div>
      </div>
      {!atEnd && (
        <button type='button' className='button to-end' onClick={goToEnd}>
          Jump to latest
        </button>
      )}
    </div>
  );
};
