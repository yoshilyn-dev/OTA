import { type CSSProperties, Fragment, type ReactNode, useRef } from 'react';

import { Light } from './components/Light/Light';
import { Motion } from './components/Motion/Motion';

import type { StepSchema } from '~shared/board';
import { DONE } from '~shared/steps';

type Column = Pick<StepSchema, 'id' | 'name'>;

type Props = {
  className?: string;
  steps: Column[];
  lit: (step: string) => boolean;
  renderTitle?: (column: Column) => ReactNode;
  renderStep: (step: string) => ReactNode;
  /** Before the first column, and between the last step and Done. */
  start?: ReactNode;
  end?: ReactNode;
  /** Drawn over the columns. */
  over?: ReactNode;
  places: number;
  children?: ReactNode;
};

export const Stage = ({
  className = '',
  steps,
  lit,
  renderTitle = ({ name }) => name,
  renderStep,
  start,
  end,
  over,
  places,
  children,
}: Props) => {
  const stage = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLCanvasElement>(null);
  const columns = [...steps, { id: DONE, name: 'Done' }];

  return (
    <div
      ref={stage}
      className={`stage ${className}`}
      style={
        {
          '--count': columns.length,
          '--steps': steps.length,
          '--places': Math.max(columns.length, places),
        } as CSSProperties
      }
    >
      <Motion className='stage-content'>
        <Light
          lit={columns.map(({ id }) => lit(id))}
          stage={stage}
          floor={floor}
        />
        <div className='columns'>
          {start}
          {columns.map((column) => (
            <Fragment key={column.id}>
              {column.id === DONE && end}
              <section className={`column${lit(column.id) ? ' lit' : ''}`}>
                <h2 title={column.name}>{renderTitle(column)}</h2>
                {renderStep(column.id)}
              </section>
            </Fragment>
          ))}
          {over}
        </div>
        <div className='floor'>
          <canvas ref={floor} />
          {children}
        </div>
      </Motion>
    </div>
  );
};
