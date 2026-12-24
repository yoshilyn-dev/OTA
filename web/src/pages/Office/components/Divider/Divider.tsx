import { type KeyboardEvent, type PointerEvent, useRef } from 'react';

import { clampShare } from '~/utils/clampShare';

const EDGE = 10;
const HALF = 5;
const STEP = 2;

type Props = {
  share: number;
  usual: number;
  onMove: (share: number) => void;
  onChange: (share: number) => void;
};

export const Divider = ({ share, usual, onMove, onChange }: Props) => {
  const dragged = useRef<number>();
  const width = innerWidth - EDGE * 2;

  const move = ({ clientX }: PointerEvent) => {
    if (dragged.current === undefined) return;
    const wanted = innerWidth - EDGE - HALF - clientX;
    dragged.current = clampShare((wanted / width) * 100, width);
    onMove(dragged.current);
  };
  const letGo = () => {
    if (dragged.current !== undefined) onChange(dragged.current);
    dragged.current = undefined;
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    const wanted = {
      ArrowLeft: share + STEP,
      ArrowRight: share - STEP,
      Home: 100,
      End: 0,
    }[event.key];
    if (wanted === undefined) return;
    event.preventDefault();
    onChange(clampShare(wanted, width));
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: an hr can't be dragged
    <div
      className='divider'
      role='separator'
      tabIndex={0}
      aria-label='Width of the two sides'
      aria-orientation='vertical'
      aria-valuenow={Math.round(100 - share)}
      aria-valuemin={Math.round(100 - clampShare(100, width))}
      aria-valuemax={Math.round(100 - clampShare(0, width))}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragged.current = share;
      }}
      onPointerMove={move}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onDoubleClick={() => onChange(clampShare(usual, width))}
      onKeyDown={handleKeyDown}
    />
  );
};
