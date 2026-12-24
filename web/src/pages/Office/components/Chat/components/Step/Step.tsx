import { memo, useState } from 'react';

import { Change } from '../Change/Change';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import type { StepItem } from '~/utils/groupSteps';

const STATES = {
  running: { word: 'running', icon: null },
  done: { word: 'done', icon: 'tick' },
  failed: { word: 'failed', icon: 'cross' },
  stopped: { word: 'stopped', icon: 'cross' },
} as const;
const FITS = 50;

export const Step = memo(({ step }: { step: StepItem }) => {
  const [open, setOpen] = useState(false);
  const { label, detail, state, output, change } = step;
  const { word, icon } = STATES[state];
  const hasMore = Boolean(output || change || detail.length > FITS);

  const line = (
    <>
      <i className={`step-state ${state}`}>
        {icon && <PixelIcon name={icon} scale={1} />}
      </i>
      <span className='step-text'>
        {label} {detail && <code>{detail}</code>}
      </span>
      <span className={icon === 'cross' ? 'step-word' : 'unseen'}>{word}</span>
    </>
  );

  if (!hasMore) return <div className='step'>{line}</div>;
  return (
    <div>
      <button
        type='button'
        className='step'
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {line}
      </button>
      {open && change && <Change {...change} />}
      {open && output && <pre className='output'>{output}</pre>}
    </div>
  );
});
