import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import type { Picture } from '~/utils/readDrafts';

type Props = { pictures: Picture[]; onRemove: (id: string) => void };

export const Pictures = ({ pictures, onRemove }: Props) => (
  <ul className='pictures' aria-label='Pictures to send'>
    {pictures.map(({ id, name, type, data }) => (
      <li key={id}>
        <img src={`data:${type};base64,${data}`} alt={name} decoding='async' />
        <button
          type='button'
          aria-label={`Remove ${name}`}
          title={`Remove ${name}`}
          onClick={() => onRemove(id)}
        >
          <PixelIcon name='cross' />
        </button>
      </li>
    ))}
  </ul>
);
