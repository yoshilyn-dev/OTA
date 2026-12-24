import { compareLines } from '~/utils/compareLines';

const MARKS = { same: ' ', gone: '−', new: '+' };

type Props = { before: string; after: string };

export const Change = ({ before, after }: Props) => (
  <pre className='change'>
    {compareLines(before, after).map(({ kind, text }, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the lines never change place
      <span key={index} className={kind}>
        {`${MARKS[kind]} ${text}\n`}
      </span>
    ))}
  </pre>
);
