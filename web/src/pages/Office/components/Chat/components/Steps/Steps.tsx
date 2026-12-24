import { useState } from 'react';

import { Step } from '../Step/Step';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { describeSteps } from '~/utils/describeSteps';
import type { StepItem } from '~/utils/groupSteps';

const MANY = 3;

export const Steps = ({ steps }: { steps: StepItem[] }) => {
  const [open, setOpen] = useState(false);
  const finished = steps.filter(({ state }) => state !== 'running');
  const running = steps.filter(({ state }) => state === 'running');
  const many = finished.length >= MANY;
  const shown = many && !open ? running : [...finished, ...running];

  return (
    <div className='steps' onClickCapture={() => many || setOpen(true)}>
      {many && (
        <button
          type='button'
          className='step fold'
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <i className='step-state'>
            <PixelIcon name='more' scale={1} />
          </i>
          {describeSteps(finished)}
        </button>
      )}
      {shown.map((step) => (
        <Step key={step.id} step={step} />
      ))}
    </div>
  );
};
