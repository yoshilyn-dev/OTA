import { type CSSProperties, type ReactNode, useRef } from 'react';

import { Light } from './components/Light/Light';
import { Motion } from './components/Motion/Motion';

import { STEP_TEXT } from '~/constants/steps';
import type { StepSchema } from '~shared/board';
import { STEPS } from '~shared/steps';

type Props = {
  className?: string;
  lit: (step: StepSchema) => boolean;
  renderStep: (step: StepSchema) => ReactNode;
  places: number;
  children?: ReactNode;
};

export const Stage = ({
  className = '',
  lit,
  renderStep,
  places,
  children,
}: Props) => {
  const stage = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLCanvasElement>(null);

  return (
    <div
      ref={stage}
      className={`stage ${className}`}
      style={{ '--places': Math.max(STEPS.length, places) } as CSSProperties}
    >
      <Motion className='stage-content'>
        <Light lit={STEPS.map(lit)} stage={stage} floor={floor} />
        <div className='columns'>
          {STEPS.map((step) => (
            <section key={step} className={`column${lit(step) ? ' lit' : ''}`}>
              <h2>{STEP_TEXT[step]}</h2>
              {renderStep(step)}
            </section>
          ))}
        </div>
        <div className='floor'>
          <canvas ref={floor} />
          {children}
        </div>
      </Motion>
    </div>
  );
};
