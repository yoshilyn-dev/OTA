import { type RefObject, useEffect, useRef } from 'react';

const SIZE = 13;
const ICON = [
  '...###...',
  '..#####..',
  '..#####..',
  '..#####..',
  '..#####..',
  '#.#####.#',
  '#..###..#',
  '.#.....#.',
  '..#####..',
  '....#....',
  '..#####..',
];
const BARS = [0, 1, 2, 3, 4];
const FULL = 0.15;

const drawIcon = (context: CanvasRenderingContext2D) => {
  context.fillStyle = '#0e0e0e';
  ICON.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      if (pixel === '#') context.fillRect(x + 2, y + 1, 1, 1);
    });
  });
};

const drawBars = (context: CanvasRenderingContext2D, loudness: number) => {
  context.fillStyle = '#f2f2ef';
  const now = performance.now() / 110;
  for (const bar of BARS) {
    const sway = 0.65 + 0.35 * Math.sin(now + bar * 1.9);
    const height = 1 + Math.round(Math.min(1, loudness / FULL) * sway * 10);
    context.fillRect(bar * 3, Math.floor((SIZE - height) / 2), 1, height);
  }
};

type Props = {
  listening: boolean;
  loudness: RefObject<number>;
  onToggle: () => void;
};

export const MicButton = ({ listening, loudness, onToggle }: Props) => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const draw = () => {
      context.clearRect(0, 0, SIZE, SIZE);
      if (listening) drawBars(context, loudness.current ?? 0);
      else drawIcon(context);
    };
    draw();
    if (!listening) return;
    const timer = setInterval(draw, 60);
    return () => clearInterval(timer);
  }, [listening, loudness]);

  return (
    <button
      type='button'
      className='mic'
      aria-pressed={listening}
      aria-label={listening ? 'Stop listening' : 'Talk'}
      title='Talk (or hold Ctrl+Space)'
      onClick={onToggle}
    >
      <canvas ref={canvas} width={SIZE} height={SIZE} />
    </button>
  );
};
