import { useState } from 'react';

import { Markdown } from '~/components/Markdown/Markdown';

const LONG_TEXT = 260;
const LONG_LINES = 6;

export const Brief = ({ text }: { text: string }) => {
  const [whole, setWhole] = useState(false);
  const isLong =
    text.length > LONG_TEXT ||
    text.split('\n', LONG_LINES).length === LONG_LINES;

  return (
    <div className='brief'>
      <div className={isLong && !whole ? 'brief-cut' : ''}>
        <Markdown text={text} />
      </div>
      {isLong && (
        <button
          type='button'
          className='link'
          aria-expanded={whole}
          onClick={() => setWhole(!whole)}
        >
          {whole ? 'Show less' : 'Show all of it'}
        </button>
      )}
    </div>
  );
};
