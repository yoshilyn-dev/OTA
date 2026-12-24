import { type PointerEvent, useRef, useState } from 'react';

import type { StepSchema } from '~shared/board';

const FAR_ENOUGH = 5;
const EDGE = 36;

/** Null is the bench. */
type Target = string | null;
type Pal = { agent: string; from: Target };
type Drag = Pal & {
  x: number;
  y: number;
  scrolled: number;
  over: Target;
  moving: boolean;
};

export const useDragPal = (
  steps: StepSchema[],
  onDrop: (pal: Pal, step: Target) => boolean
) => {
  const drag = useRef<Drag | null>(null);
  const [held, setHeld] = useState<(Pal & { over: Target }) | null>(null);

  const findTarget = (stage: Element, x: number, y: number): Target => {
    const floor = stage.querySelector('.floor')?.getBoundingClientRect();
    if (floor && y > floor.top) return null;
    const columns = [...stage.querySelectorAll('.column')];
    const index = columns.findIndex(
      (column) => x < column.getBoundingClientRect().right
    );
    return (steps[index] ?? steps.at(-1))?.id ?? null;
  };

  const start = (pal: Pal, event: PointerEvent<HTMLElement>) => {
    if (event.button) return;
    // At once, because a fast mouse is gone before the first move.
    event.currentTarget.setPointerCapture(event.pointerId);
    const stage = event.currentTarget.closest('.stage');
    drag.current = {
      ...pal,
      x: event.clientX,
      y: event.clientY,
      scrolled: stage?.scrollLeft ?? 0,
      over: null,
      moving: false,
    };
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    const pal = event.currentTarget;
    const stage = pal.closest('.stage');
    if (!now || !stage) return;
    const { clientX, clientY } = event;
    const far = Math.hypot(clientX - now.x, clientY - now.y);
    if (!now.moving && far < FAR_ENOUGH) return;

    const edge = stage.getBoundingClientRect();
    if (clientX > edge.right - EDGE) stage.scrollBy(EDGE / 3, 0);
    if (clientX < edge.left + EDGE) stage.scrollBy(-EDGE / 3, 0);
    const x = clientX - now.x + stage.scrollLeft - now.scrolled;
    pal.style.transform = `translate(${x}px, ${clientY - now.y}px)`;

    const over = findTarget(stage, clientX, clientY);
    const { agent, from } = now;
    if (!now.moving || over !== now.over) setHeld({ agent, from, over });
    now.moving = true;
    now.over = over;
  };

  const goHome = (pal: HTMLElement) => {
    const { transform } = pal.style;
    pal.style.transform = '';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    pal.animate([{ transform }, { transform: 'none' }], {
      duration: 300,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    drag.current = null;
    if (!now?.moving) return;
    setHeld(null);
    const isMoved = event.type === 'pointerup' && onDrop(now, now.over);
    if (!isMoved) goHome(event.currentTarget);
    // The click that follows at once, if there is one, belongs to the drag.
    const swallow = (click: Event) => click.stopPropagation();
    addEventListener('click', swallow, true);
    setTimeout(() => removeEventListener('click', swallow, true));
  };

  const follow = (agent: string, from: Target) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) =>
      start({ agent, from }, event),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
  });
  return { held, follow };
};
