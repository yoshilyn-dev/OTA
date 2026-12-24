import { useLayoutEffect, useRef } from 'react';

import type { MascotName, Pose } from '~/constants/mascots';
import { drawMascot, MASCOT_ROWS_UNDER, MASCOT_SIZE } from '~/utils/drawMascot';
import { fitToScreen } from '~/utils/fitToScreen';

const STEPS_PER_SECOND: Record<Pose, number> = {
  idle: 1.4,
  work: 5,
  ask: 3,
  listen: 2,
  sleep: 0.8,
  cheer: 5,
};
const BLINK_EVERY = 4;
const BLINK_FOR = 0.13;
const GLANCES = [0, 0, 1, 0, 0, -1];
const GLANCES_PER_SECOND = 0.6;

type Props = { name: MascotName; pose?: Pose; scale?: 1 | 2 | 3 };

export const Mascot = ({ name, pose = 'idle', scale = 2 }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);

  // Before the page is shown, or it would blink each time it changes places.
  useLayoutEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let shown: HTMLCanvasElement | undefined;
    const resize = () => {
      const pixel = fitToScreen(scale, devicePixelRatio);
      const size = `${MASCOT_SIZE * pixel}px`;
      if (canvas.style.width === size) return;
      canvas.style.width = size;
      canvas.style.height = size;
      canvas.style.marginBottom = `${-MASCOT_ROWS_UNDER * pixel}px`;
    };
    const draw = () => {
      resize();
      const now = still ? 1 : performance.now() / 1000;
      const glance = Math.floor(now * GLANCES_PER_SECOND) % GLANCES.length;
      const next = drawMascot(name, {
        pose,
        frame: Math.floor(now * STEPS_PER_SECOND[pose]) % 2 ? 1 : 0,
        blink: now % BLINK_EVERY < BLINK_FOR,
        look: pose === 'idle' ? (GLANCES[glance] ?? 0) : 0,
      });
      if (next === shown) return;
      shown = next;
      context.clearRect(0, 0, MASCOT_SIZE, MASCOT_SIZE);
      context.drawImage(next, 0, 0);
    };
    draw();
    if (still) return;
    const timer = setInterval(draw, 60);
    return () => clearInterval(timer);
  }, [name, pose, scale]);

  return (
    <span className='mascot' aria-hidden='true'>
      <canvas ref={ref} width={MASCOT_SIZE} height={MASCOT_SIZE} />
    </span>
  );
};
