import type { KeyboardEvent } from 'react';

import { EFFORT_TEXT } from '~/constants/efforts';
import type { EffortSchema } from '~shared/contract';

type Props = {
  value: EffortSchema | null;
  levels: EffortSchema[];
  onChange: (effort: EffortSchema) => void;
  none?: string;
};

export const EffortBar = ({
  value,
  levels,
  onChange,
  none = 'Up to the model',
}: Props) => {
  const current = value ? levels.indexOf(value) : -1;
  const name = value ? EFFORT_TEXT[value].name : none;

  const choose = (index: number) => {
    const next = levels[Math.max(0, Math.min(levels.length - 1, index))];
    if (next && next !== value) onChange(next);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const target = {
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      Home: 0,
      End: levels.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    choose(target);
  };

  return (
    <div className='effort'>
      <b className='effort-name'>{name}</b>
      <div
        className='effort-bar'
        role='slider'
        tabIndex={0}
        aria-label='Effort'
        aria-valuemin={value ? 1 : 0}
        aria-valuemax={levels.length}
        aria-valuenow={current + 1}
        aria-valuetext={name}
        onKeyDown={handleKeyDown}
      >
        {levels.map((level, index) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: the slider around it takes the keyboard
          // biome-ignore lint/a11y/useKeyWithClickEvents: the slider around it takes the keyboard
          <i
            key={level}
            className={index <= current ? 'full' : ''}
            onClick={() => choose(index)}
          />
        ))}
      </div>
    </div>
  );
};
