import { type ReactNode, useMemo, useState } from 'react';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { countChanges } from '~/utils/countChanges';
import { readPatch } from '~/utils/readPatch';
import type { FileChangeSchema } from '~shared/board';

const AT_ONCE = 300;
const LONGEST = 1000;
const MARKS = { same: ' ', gone: '−', new: '+' };
const KINDS = { new: 'New', changed: 'Changed', gone: 'Gone' };

type Props = {
  file: FileChangeSchema;
  isOpen: boolean;
  /** Stands before the name, outside its button. */
  children?: ReactNode;
};

export const FileChange = ({ file, isOpen, children }: Props) => {
  const { path, kind, patch } = file;
  const [open, setOpen] = useState(isOpen);
  const [most, setMost] = useState(AT_ONCE);
  const { added, gone } = useMemo(() => countChanges(patch), [patch]);
  const lines = useMemo(() => (open ? readPatch(patch) : []), [open, patch]);
  const left = lines.length - most;

  return (
    <li className='file'>
      {children}
      <button
        type='button'
        className='file-head'
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <i className='step-state'>
          <PixelIcon name='more' scale={1} />
        </i>
        <code>{path}</code>
        <small>
          {patch ? `${KINDS[kind]}, +${added} −${gone}` : KINDS[kind]}
        </small>
      </button>
      {open && !patch && <p className='note'>This is not a text file.</p>}
      {open && patch && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to be able to scroll it
        <pre className='change' tabIndex={0}>
          {lines.slice(0, most).map(({ kind, text }, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the lines never change place
            <span key={index} className={kind}>
              {kind === 'place'
                ? `${text}\n`
                : `${MARKS[kind]} ${text.slice(0, LONGEST)}\n`}
            </span>
          ))}
        </pre>
      )}
      {open && left > 0 && (
        <button
          type='button'
          className='link'
          onClick={() => setMost(most + AT_ONCE)}
        >
          {`Show more, ${left} lines are left`}
        </button>
      )}
    </li>
  );
};
