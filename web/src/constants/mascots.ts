export type Tone = 'white' | 'light' | 'mid' | 'dark' | 'ink';

export type Pose = 'idle' | 'work' | 'ask' | 'listen' | 'sleep' | 'cheer';

export type Brush = {
  dot: (x: number, y: number, tone: Tone) => void;
  box: (
    x: number,
    y: number,
    width: number,
    height: number,
    tone: Tone
  ) => void;
  art: (x: number, y: number, rows: string[], over?: boolean) => void;
  both: (paint: (at: (x: number, width?: number) => number) => void) => void;
};

export type Stage = {
  brush: Brush;
  pose: Pose;
  frame: 0 | 1;
  blink: boolean;
  /** -1 looks left, 1 looks right. */
  look: number;
  top: number;
  left: number;
  right: number;
};

type Painter = (stage: Stage) => void;

const FEDORA = [
  '.......WWWWWWWWWW.......',
  '......WWWWWLLWWWWW......',
  '......WWWWWLLWWWWW......',
  '......WWWWWWWWWWWW......',
  '.....DDDDDDDDDDDDDD.....',
  '.....DDDDDDDDDDDDDD.....',
  '.WWWWWWWWWWWWWWWWWWWWWW.',
  'WWWWWWWWWWWWWWWWWWWWWWWW',
  '...LLLLLLLLLLLLLLLLLL...',
];
const COAT = [
  'WWIIIIIIIIIIIIWW',
  'WWWIIIIIIIIIIWWW',
  'WWWWLIIIIIILWWWW',
  'WWWWWLLIILLWWWWW',
  'WWWWWWWLLWWWWWWW',
  'WWWWWWWLLWWWWWWW',
  'DDDDDDDMMDDDDDDD',
  'WWWWWWWLLWWWWWWW',
  'WWWWWWWLLWWWWWWW',
  'WWWWWWWLLWWWWWWW',
  '.WWWWWWLLWWWWWW.',
];
const LAPTOP = [
  'MMMMMMMMMMMMMM',
  'MDDDDDDDDDDDDM',
  'MDDDDDDDDDDDDM',
  'MDDDDDWWDDDDDM',
  'MDDDDDWWDDDDDM',
  'MDDDDDDDDDDDDM',
  'MMMMMMMMMMMMMM',
];
const GROUND = 30;
/** From here on up an arm no longer rests against the coat. */
const RAISED = 16;
/** A sleeping agent pulls the hat over its eyes. */
const PULLED = 3;

const AROUND = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** With an edge, but only where it is in front of something. */
const put = ({ art }: Brush, x: number, y: number, rows: string[]) => {
  const edge = rows.map((row) => row.replace(/\w/g, 'I'));
  for (const [i, j] of AROUND) art(x + i, y + j, edge, true);
  art(x, y, rows);
};

const mirror = (rows: string[]) =>
  rows.map((row) => [...row].reverse().join(''));

const arm = ({ brush, top }: Stage, isLeft: boolean, y: number) => {
  if (y > RAISED) {
    const sleeve = ['.W.', 'WWM', 'WWM', 'WWM', 'WWM'];
    brush.art(isLeft ? 6 : 23, y, isLeft ? sleeve : mirror(sleeve));
    return;
  }
  const length = top + 8 - y;
  const sleeve = Array.from({ length }, (_, row) => {
    if (row < 2) return 'LLL...';
    return row < 4 ? '.WWW..' : '..WWWW';
  });
  put(brush, isLeft ? 2 : 24, y, isLeft ? sleeve : mirror(sleeve));
};

const eyes: Painter = ({ brush, top, pose, blink, look }) => {
  if (pose === 'sleep') return;
  const y = top + (pose === 'listen' ? 0 : 1);
  brush.both((at) => {
    const x = at(12, 2) + look;
    if (blink) brush.box(x, y + 2, 2, 1, 'white');
    else brush.box(x, y, 2, 3, 'white');
  });
};

/** Whatever is worn on the face goes under the hat. */
const body = (stage: Stage, hat = FEDORA, face = eyes) => {
  const { brush, top, left, right, pose } = stage;
  const isAsleep = pose === 'sleep';
  if (!isAsleep) {
    brush.both((at) => brush.box(at(10, 4), top + 15, 4, 1, 'dark'));
  }
  brush.box(9, top - 1, 14, 5, 'ink');
  brush.art(8, top + 4, COAT.slice(0, GROUND - top - 4));
  face(stage);
  const down = isAsleep ? PULLED : 0;
  brush.art(16 - (hat[0]?.length ?? 0) / 2, top - hat.length + down, hat);
  arm(stage, true, left);
  arm(stage, false, right);
};

const hold = ({ brush, pose, right }: Stage, rows: string[]) => {
  if (pose === 'sleep') return;
  const x = Math.min(25, 31 - (rows[0]?.length ?? 0));
  put(brush, x, right + 7 - rows.length, rows);
};

const plain: Painter = (stage) => {
  body(stage);
  if (stage.pose === 'work') stage.brush.art(9, 23, LAPTOP);
};

const translator: Painter = (stage) => {
  const { brush, top, frame } = stage;
  body(stage);
  brush.both((at) => {
    brush.box(at(6, 3), top - 1, 3, 5, 'dark');
    brush.box(at(6, 1), top, 1, 3, 'mid');
  });
  brush.art(8, top + 4, ['M.....', '.MMMML']);
  const letter = frame
    ? ['WWWWWWW', 'WWWIWWW', 'WIIIIIW', 'WWIWIWW', 'WWWIWWW', 'WIIWIIW']
    : ['WWWWWWW', 'WWWIWWW', 'WWIWIWW', 'WWIIIWW', 'WWIWIWW', 'WWIWIWW'];
  hold(stage, [...letter, 'WWWWWWW']);
};

const manager: Painter = (stage) => {
  body(stage);
  stage.brush.art(12, stage.top + 6, [
    'WMMDDMMW',
    '.WMDDMW.',
    '..WDDW..',
    '.WDDDDW.',
    '..WDDW..',
    '...WW...',
  ]);
  hold(stage, [
    '..DD..',
    'MMDDMM',
    'MWWWWM',
    'MWIIWM',
    'MWWWWM',
    'MWIIWM',
    'MWWWWM',
    'MMMMMM',
  ]);
};

const builder: Painter = (stage) => {
  body(stage, [
    '........LLLLLL........',
    '.....MMMLLLLLLMMM.....',
    '....MMMMLLLLLLMMMM....',
    '...MMMMMLLLLLLMMMMM...',
    '...MMMMMLLLLLLMMMMM...',
    'DDDDDDDDDDDDDDDDDDDDDD',
    '..DDDDDDDDDDDDDDDDDD..',
  ]);
  hold(stage, [
    'M...M',
    'MM.MM',
    'MMMMM',
    '.MMM.',
    '..M..',
    '..M..',
    '..M..',
    '..M..',
    '..M..',
  ]);
};

const painter: Painter = (stage) => {
  body(stage, [
    '..........MM..........',
    '.....MMMMMMMMMMMM.....',
    '..MMMMMMMMMMMMMMMMM...',
    '.MMMMMMMMMMMMMMMMMMM..',
    'MMMMMMMMMMMMMMMMMMMM..',
    '.MMMMMMMMMMMMMMMMMMM..',
    '...DDDDDDDDDDDDDDDD...',
  ]);
  stage.brush.art(10, stage.top + 8, ['.M.', 'MMM', '..M']);
  hold(stage, [
    '..D..',
    '.DDD.',
    '.DDD.',
    '.LLL.',
    '..M..',
    '..M..',
    '..M..',
    '..M..',
    '..M..',
  ]);
};

const glasses: Painter = ({ brush, top, pose, blink, look }) => {
  if (pose === 'sleep') return;
  const y = top + (pose === 'listen' ? 0 : 1);
  brush.both((at) => {
    const x = at(10, 5);
    brush.box(x + 1, y - 1, 3, 5, 'white');
    brush.box(x, y, 5, 3, 'white');
    if (blink) brush.box(x + 1, y + 1, 3, 1, 'ink');
    else brush.box(x + 2 + look, y, 1, 3, 'ink');
  });
  brush.box(15, y + 1, 2, 1, 'white');
};

const reviewer: Painter = (stage) => {
  body(stage, FEDORA, glasses);
  hold(stage, [
    '.MMMM.',
    'MLWWLM',
    'MWWLLM',
    'MWLLLM',
    'MLLLLM',
    '.MMMM.',
    '..DD..',
    '..DD..',
    '..DD..',
  ]);
};

const tester: Painter = (stage) => {
  const { brush, top, pose, frame } = stage;
  body(stage);
  brush.art(8, top - 6 + (pose === 'sleep' ? PULLED : 0), [
    '.DDDDDD..DDDDDD.',
    'DMWWMMMDDMWWMMMD',
    'DMWMMMMDDMWMMMMD',
    '.DDDDDD..DDDDDD.',
  ]);
  hold(stage, [
    frame ? '...L..' : '..L...',
    '.LLLL.',
    '..WW..',
    '..WW..',
    '.WWWW.',
    'WMMMMW',
    'WMMMMW',
    '.WWWW.',
  ]);
};

const guard: Painter = (stage) => {
  body(stage, [
    '....MMMMMMMMMMMMMM....',
    '..MMMMMMMMWWMMMMMMMM..',
    '..MMMMMMMWWWWMMMMMMM..',
    '...MMMMMMMWWMMMMMMM...',
    '....DDDDDDDDDDDDDD....',
    '....DDDDDDDDDDDDDD....',
    '..DDDDDDDDDDDDDDDDDD..',
  ]);
  hold(stage, [
    'MMMMMM',
    'MWWWWM',
    'MWDDWM',
    'MWDDWM',
    'MWWWWM',
    '.MWWM.',
    '..MM..',
  ]);
};

const writer: Painter = (stage) => {
  body(stage);
  stage.brush.art(8, stage.top + 4, [
    '.DDMMDDMMDDMMDD.',
    'MDDMMDDMMDDMMDDM',
    '.DDMMDDMMDDMMDD.',
    '...DDMM.........',
    '...DDMM.........',
    '...DDMM.........',
  ]);
  hold(stage, [
    '..I..',
    '.WWW.',
    '.LMD.',
    '.LMD.',
    '.LMD.',
    '.LMD.',
    '.LMD.',
    '.WWW.',
    '.DDD.',
  ]);
};

export const MASCOTS = {
  claude: plain,
  translator,
  manager,
  builder,
  painter,
  reviewer,
  tester,
  guard,
  writer,
} as const satisfies Record<string, Painter>;

export type MascotName = keyof typeof MASCOTS;
