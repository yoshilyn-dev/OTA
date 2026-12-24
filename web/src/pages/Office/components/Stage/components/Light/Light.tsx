import { type RefObject, useEffect, useRef } from 'react';

import { ditherLight } from '~/utils/ditherLight';

const CELL = 4;
const UNDER = 12;
const FADE = 6;
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SPEED = 4;

type Props = {
  lit: boolean[];
  stage: RefObject<HTMLElement>;
  floor: RefObject<HTMLCanvasElement>;
};

export const Light = ({ lit, stage, floor }: Props) => {
  const back = useRef<HTMLCanvasElement>(null);
  const glow = useRef(lit.map(() => 0));
  const wanted = useRef(lit);
  wanted.current = lit;
  const wake = useRef<() => void>();
  const signal = lit.join();

  useEffect(() => {
    const box = stage.current;
    const behind = back.current?.getContext('2d');
    const front = floor.current?.getContext('2d');
    if (!box || !behind || !front) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = 0;

    const draw = () => {
      const content = box.firstElementChild;
      const width = Math.ceil((content?.clientWidth ?? 0) / CELL);
      const height = Math.ceil(box.clientHeight / CELL);
      const rowsInFront = Math.ceil(front.canvas.clientHeight / CELL);
      if (!content || !width || !height) return;
      const from = content.getBoundingClientRect().left;
      const columns = [...content.querySelectorAll('.column')];
      const pixels = ditherLight({
        width,
        height,
        floor: height - UNDER,
        lights: columns.map((column, index) => {
          const at = column.getBoundingClientRect();
          return {
            x: (at.left - from + at.width / 2) / CELL,
            width: at.width / CELL,
            glow: glow.current[index] ?? 0,
          };
        }),
      });
      for (const { canvas } of [behind, front]) {
        const rows = canvas === front.canvas ? rowsInFront : height;
        if (canvas.width === width && canvas.height === rows) continue;
        canvas.width = width;
        canvas.height = rows;
        if (canvas === front.canvas) continue;
        canvas.style.width = `${width * CELL}px`;
        canvas.style.height = `${rows * CELL}px`;
        canvas.style.top = `${box.clientHeight - rows * CELL}px`;
      }
      behind.putImageData(new ImageData(pixels, width), 0, 0);
      const under = pixels.slice(-rowsInFront * width * 4);
      for (let i = 0; i < FADE * width; i += 1) {
        const y = Math.floor(i / width);
        const order = ORDER[(y % 4) * 4 + ((i % width) % 4)] ?? 0;
        if ((order + 0.5) / 16 > (y + 0.5) / FADE) under[i * 4 + 3] = 0;
      }
      front.putImageData(new ImageData(under, width), 0, 0);
    };

    const step = (now: number) => {
      const passed = still ? 1 : Math.min(0.1, (now - last) / 1000);
      last = now;
      let moving = false;
      glow.current = wanted.current.map((on, index) => {
        const goal = on ? 1 : 0;
        const is = glow.current[index] ?? 0;
        const next = is + (goal - is) * Math.min(1, passed * SPEED);
        if (Math.abs(goal - next) < 0.01) return goal;
        moving = true;
        return next;
      });
      draw();
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const start = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    wake.current = start;
    const observer = new ResizeObserver(draw);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    start();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [stage, floor]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another column was lit
  useEffect(() => wake.current?.(), [signal]);

  return (
    <div className='light' aria-hidden='true'>
      <canvas ref={back} />
    </div>
  );
};
