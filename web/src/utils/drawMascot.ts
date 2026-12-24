import {
  type Brush,
  MASCOTS,
  type MascotName,
  type Pose,
  type Stage,
  type Tone,
} from '~/constants/mascots';

export const MASCOT_SIZE = 32;
export const MASCOT_ROWS_UNDER = 2;

const COLORS: Record<Tone, string> = {
  white: '#f2f2ef',
  light: '#c6c6c1',
  mid: '#8a8a86',
  dark: '#434343',
  ink: '#0e0e0e',
};

const LETTERS: Record<string, Tone> = {
  W: 'white',
  L: 'light',
  M: 'mid',
  D: 'dark',
  I: 'ink',
};

type Moves = Pick<Stage, 'top' | 'left' | 'right'>;
const STILL: Moves = { top: 14, left: 21, right: 21 };
const MOVES: Record<Pose, [Moves, Moves]> = {
  idle: [STILL, STILL],
  work: [
    { ...STILL, right: 18 },
    { ...STILL, left: 19 },
  ],
  ask: [
    { ...STILL, left: 15 },
    { ...STILL, left: 12 },
  ],
  listen: [
    { ...STILL, left: 18, right: 18 },
    { ...STILL, left: 18, right: 18 },
  ],
  sleep: [
    { top: 17, left: 25, right: 25 },
    { top: 18, left: 25, right: 25 },
  ],
  cheer: [
    { ...STILL, left: 14, right: 14 },
    { top: 11, left: 9, right: 9 },
  ],
};

type Pixels = (Tone | undefined)[];

const createBrush = (pixels: Pixels): Brush => {
  const dot: Brush['dot'] = (x, y, tone) => {
    if (x < 0 || x >= MASCOT_SIZE || y < 0 || y >= MASCOT_SIZE) return;
    pixels[y * MASCOT_SIZE + x] = tone;
  };
  return {
    dot,
    box: (x, y, width, height, tone) => {
      for (let row = 0; row < height; row += 1) {
        for (let i = 0; i < width; i += 1) dot(x + i, y + row, tone);
      }
    },
    art: (x, y, rows, over) => {
      rows.forEach((row, j) => {
        [...row].forEach((letter, i) => {
          const tone = LETTERS[letter];
          const under = pixels[(y + j) * MASCOT_SIZE + x + i];
          if (tone && (under || !over)) dot(x + i, y + j, tone);
        });
      });
    },
    both: (paint) => {
      paint((x) => x);
      paint((x, width = 1) => MASCOT_SIZE - x - width);
    },
  };
};

const snore = ({ box, dot }: Brush, frame: number) => {
  const y = frame ? 1 : 2;
  box(27, y, 4, 1, 'mid');
  dot(29, y + 1, 'mid');
  dot(28, y + 2, 'mid');
  box(27, y + 3, 4, 1, 'mid');
};

const outline = (pixels: Pixels): Pixels =>
  pixels.map((tone, index) => {
    const x = index % MASCOT_SIZE;
    const touches =
      pixels[index - MASCOT_SIZE] ||
      pixels[index + MASCOT_SIZE] ||
      (x > 0 && pixels[index - 1]) ||
      (x < MASCOT_SIZE - 1 && pixels[index + 1]);
    return tone ?? (touches ? 'ink' : undefined);
  });

type Look = Pick<Stage, 'pose' | 'frame' | 'blink' | 'look'>;
const cache = new Map<string, HTMLCanvasElement>();

export const drawMascot = (
  name: MascotName,
  { pose, frame, blink, look }: Look
): HTMLCanvasElement => {
  const key = [name, pose, frame, blink, look].join();
  const known = cache.get(key);
  if (known) return known;

  const pixels: Pixels = Array(MASCOT_SIZE * MASCOT_SIZE).fill(undefined);
  const brush = createBrush(pixels);
  MASCOTS[name]({ brush, pose, frame, blink, look, ...MOVES[pose][frame] });
  const outlined = outline(pixels);
  if (pose === 'sleep') snore(createBrush(outlined), frame);

  const canvas = document.createElement('canvas');
  canvas.width = MASCOT_SIZE;
  canvas.height = MASCOT_SIZE;
  const context = canvas.getContext('2d');
  outlined.forEach((tone, index) => {
    if (!tone || !context) return;
    context.fillStyle = COLORS[tone];
    context.fillRect(
      index % MASCOT_SIZE,
      Math.floor(index / MASCOT_SIZE),
      1,
      1
    );
  });
  cache.set(key, canvas);
  return canvas;
};
