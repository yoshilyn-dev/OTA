import { memo, useState } from 'react';

const LONG_TEXT = 1200;
const LONG_LINES = 14;

type Props = {
  text: string;
  images: number;
  to?: string;
};

export const Message = memo(({ text, images, to }: Props) => {
  const [whole, setWhole] = useState(false);
  const long =
    text.length > LONG_TEXT ||
    text.split('\n', LONG_LINES).length === LONG_LINES;

  return (
    <div className='you'>
      {to && <small>{`To ${to}`}</small>}
      {text && <p className={long && !whole ? 'cut' : ''}>{text}</p>}
      {long && (
        <button
          type='button'
          aria-expanded={whole}
          onClick={() => setWhole(!whole)}
        >
          {whole ? 'Show less' : 'Show all of it'}
        </button>
      )}
      {images > 0 && (
        <small>{images === 1 ? '1 picture' : `${images} pictures`}</small>
      )}
    </div>
  );
});
