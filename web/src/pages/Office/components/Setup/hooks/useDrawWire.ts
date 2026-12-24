import { type PointerEvent, useEffect, useRef, useState } from 'react';

import type { Point } from '~/utils/layWires';
import type { RouteSchema, StepSchema, WireSchema } from '~shared/board';
import { checkWire } from '~shared/routes/checkWire';

const FAR_ENOUGH = 5;
const EDGE = 36;
const READABLE_FOR = 7000;

type Start = Pick<WireSchema, 'from' | 'when'>;
type Refused = NonNullable<ReturnType<typeof checkWire>>;
export type Drawn = Start & {
  /** Where the mouse is, over the columns. */
  at: Point;
  over: string | null;
  refused: Refused | null;
};

export const useDrawWire = (
  route: RouteSchema | undefined,
  steps: StepSchema[],
  onDraw: (wire: Start & { to: string }) => void
) => {
  const start = useRef<(Start & Point) | null>(null);
  // The last move can come right before the release, without a render between.
  const last = useRef<Drawn | null>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [refused, setRefused] = useState<Refused | null>(null);
  const isDrawing = drawn !== null;
  const draw = (next: Drawn | null) => {
    last.current = next;
    setDrawn(next);
  };

  useEffect(() => {
    if (!refused) return;
    const timer = setTimeout(() => setRefused(null), READABLE_FOR);
    return () => clearTimeout(timer);
  }, [refused]);

  useEffect(() => {
    if (!isDrawing) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      start.current = null;
      last.current = null;
      setDrawn(null);
    };
    addEventListener('keydown', cancel, true);
    return () => removeEventListener('keydown', cancel, true);
  }, [isDrawing]);

  const move = (event: PointerEvent<HTMLElement>) => {
    const now = start.current;
    const columns = event.currentTarget.closest('.columns');
    const stage = columns?.closest('.stage');
    if (!now || !route || !columns || !stage) return;
    const { clientX: x, clientY: y } = event;
    if (!last.current && Math.hypot(x - now.x, y - now.y) < FAR_ENOUGH) return;

    const view = stage.getBoundingClientRect();
    if (x > view.right - EDGE) stage.scrollBy(EDGE / 3, 0);
    if (x < view.left + EDGE) stage.scrollBy(-EDGE / 3, 0);
    const floor = stage.querySelector('.floor')?.getBoundingClientRect();
    if (floor && y > floor.top - EDGE) stage.scrollBy(0, EDGE / 3);
    if (y < view.top + EDGE) stage.scrollBy(0, -EDGE / 3);
    const { from, when } = now;
    const block = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>('[data-block]')?.dataset.block;
    const over = block && block !== from ? block : null;
    const edge = columns.getBoundingClientRect();
    setRefused(null);
    draw({
      from,
      when,
      at: { x: Math.round(x - edge.left), y: Math.round(y - edge.top) },
      over,
      refused: over ? checkWire(route, { from, to: over, when }, steps) : null,
    });
  };

  const end = (event: PointerEvent<HTMLElement>) => {
    const drop = last.current;
    start.current = null;
    draw(null);
    if (!drop?.over || event.type !== 'pointerup') return;
    const { from, when, over: to } = drop;
    if (drop.refused) setRefused(drop.refused);
    else onDraw({ from, when, to });
  };

  const pull = (from: string, when: WireSchema['when']) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = { from, when, x: event.clientX, y: event.clientY };
    },
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
  });
  return { drawn, refused: drawn?.refused ?? refused, pull };
};
