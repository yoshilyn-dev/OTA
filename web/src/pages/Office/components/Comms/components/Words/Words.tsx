import { splitCode } from '~/utils/splitCode';

type Part = { text: string; isCode: boolean; from: number };
type Props = {
  text: string;
  count?: number;
};

export const Words = ({ text, count = text.length }: Props) => {
  let from = 0;
  const parts: Part[] = splitCode(text).map((part) => {
    const placed = { ...part, from };
    from += part.text.length;
    return placed;
  });
  return parts.map(({ text: words, isCode, from: start }) => {
    const shown = Math.max(0, count - start);
    const rest = words.slice(shown);
    const inside = (
      <>
        {words.slice(0, shown)}
        {rest && <span className='untyped'>{rest}</span>}
      </>
    );
    return isCode ? (
      <code key={start} className={shown ? undefined : 'untyped'}>
        {inside}
      </code>
    ) : (
      <span key={start}>{inside}</span>
    );
  });
};
