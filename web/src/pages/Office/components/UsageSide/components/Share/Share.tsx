import { describeShare } from '~/utils/describeShare';
import { formatTokens } from '~/utils/formatTokens';

type Props = {
  name: string;
  about?: string;
  tokens: number;
  all: number;
  pressed?: boolean;
  onClick?: () => void;
};

export const Share = (props: Props) => {
  const { name, about, tokens, all, pressed, onClick } = props;
  const row = (
    <>
      <span>{name}</span>
      <small>{formatTokens(tokens)}</small>
      <em>{describeShare(tokens, all)}</em>
      <i style={{ width: `${(tokens / all) * 100}%` }} />
    </>
  );
  return (
    <li>
      {onClick ? (
        <button
          type='button'
          title={about}
          aria-pressed={pressed}
          onClick={onClick}
        >
          {row}
        </button>
      ) : (
        <div>{row}</div>
      )}
    </li>
  );
};
