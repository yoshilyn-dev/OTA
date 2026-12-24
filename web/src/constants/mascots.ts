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

const FACE = 3;
const LAPTOP = [
  'MMMMMMMMMMMMMM',
  'MDDDDDDDDDDDDM',
  'MDDDDDDDDDDDDM',
  'MDDDDDWWDDDDDM',
  'MDDDDDWWDDDDDM',
  'MDDDDDDDDDDDDM',
  'MMMMMMMMMMMMMM',
];

const body: Painter = ({ brush, top, left, right, pose, blink, look }) => {
  const { box, both } = brush;
  const asleep = pose === 'sleep';
  if (!asleep) {
    both((at) => {
      box(at(8, 2), top + 13, 2, 3, 'white');
      box(at(11, 2), top + 13, 2, 3, 'white');
    });
  }
  box(6, top, 20, 13, 'white');
  box(3, left, 3, 4, 'white');
  box(26, right, 3, 4, 'white');
  const closed = blink || asleep;
  const eyes = top + FACE - (pose === 'listen' ? 1 : 0);
  both((at) => {
    const x = at(9, 2) + look;
    if (closed) box(x, eyes + 2, 2, 1, 'ink');
    else box(x, eyes, 2, 4, 'ink');
  });
};

const AROUND = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

const hold = ({ brush, pose, right }: Stage, rows: string[], down = 0) => {
  if (pose === 'sleep') return;
  const x = 31 - (rows[0]?.length ?? 0);
  const y = right + 3 - rows.length + down;
  const edge = rows.map((row) => row.replace(/\w/g, 'I'));
  for (const [i, j] of AROUND) brush.art(x + i, y + j, edge, true);
  brush.art(x, y, rows);
};

const plain: Painter = (stage) => {
  body(stage);
  if (stage.pose === 'work') stage.brush.art(9, 23, LAPTOP);
};

const translator: Painter = (stage) => {
  const { brush, top, frame } = stage;
  body(stage);
  brush.box(7, top - 2, 18, 2, 'mid');
  brush.both((at) => {
    brush.box(at(5, 2), top - 1, 2, 4, 'mid');
    brush.box(at(4, 3), top + 2, 3, 5, 'dark');
    brush.box(at(4, 1), top + 3, 1, 3, 'mid');
  });
  brush.art(6, top + 7, ['D......', '.D.....', '..DDDDM']);
  const letter = frame
    ? ['WWWWWWW', 'WWWIWWW', 'WIIIIIW', 'WWIWIWW', 'WWWIWWW', 'WIIWIIW']
    : ['WWWWWWW', 'WWWIWWW', 'WWIWIWW', 'WWIIIWW', 'WWIWIWW', 'WWIWIWW'];
  hold(stage, [...letter, 'WWWWWWW'], 4);
};

const manager: Painter = (stage) => {
  const { brush, top } = stage;
  body(stage);
  brush.art(13, top + 8, [
    'MMDDMM',
    '.MDDM.',
    '..DD..',
    '..DD..',
    '.DDDD.',
    '..DD..',
  ]);
  hold(
    stage,
    [
      '..DD..',
      'MMDDMM',
      'MWWWWM',
      'MWIIWM',
      'MWWWWM',
      'MWIIWM',
      'MWWWWM',
      'MMMMMM',
    ],
    2
  );
};

const builder: Painter = (stage) => {
  body(stage);
  stage.brush.art(5, stage.top - 6, [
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
  body(stage);
  stage.brush.art(5, stage.top - 6, [
    '..........MM..........',
    '.....MMMMMMMMMMMM.....',
    '..MMMMMMMMMMMMMMMMM...',
    '.MMMMMMMMMMMMMMMMMMM..',
    'MMMMMMMMMMMMMMMMMMMM..',
    '.MMMMMMMMMMMMMMMMMMM..',
    '...DDDDDDDDDDDDDDDD...',
  ]);
  stage.brush.art(20, stage.top + 8, ['MM.', '.MM']);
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

const reviewer: Painter = (stage) => {
  const { brush, top } = stage;
  body(stage);
  brush.both((at) => {
    const x = at(7, 6);
    brush.box(x + 1, top + 1, 4, 1, 'dark');
    brush.box(x + 1, top + 8, 4, 1, 'dark');
    brush.box(x, top + 2, 1, 6, 'dark');
    brush.box(x + 5, top + 2, 1, 6, 'dark');
  });
  brush.box(13, top + 4, 6, 1, 'dark');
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
  const { brush, top, frame } = stage;
  body(stage);
  brush.art(6, top - 3, [
    '..DDDDDD....DDDDDD..',
    '.DLLLLLLDDDDLLLLLLD.',
    'DDLWWLLLD..DLWWLLLDD',
    '..DDDDDD....DDDDDD..',
  ]);
  brush.art(6, top + 9, [
    '.......LMMMML.......',
    'LLLLLLLLLMMLLLLLLLLL',
    'LLLLLLLLLMMLLLDDDLLL',
    'LLLLLLLLLMMLLLLLLLLL',
  ]);
  hold(
    stage,
    [
      frame ? '...L..' : '..L...',
      '.LLLL.',
      '..WW..',
      '..WW..',
      '.WWWW.',
      'WMMMMW',
      'WMMMMW',
      '.WWWW.',
    ],
    1
  );
};

const guard: Painter = (stage) => {
  body(stage);
  stage.brush.art(5, stage.top - 6, [
    '....MMMMMMMMMMMMMM....',
    '..MMMMMMMMWWMMMMMMMM..',
    '..MMMMMMMWWWWMMMMMMM..',
    '...MMMMMMMWWMMMMMMM...',
    '....DDDDDDDDDDDDDD....',
    '....DDDDDDDDDDDDDD....',
    '..IIIIIIIIIIIIIIIIII..',
  ]);
  hold(
    stage,
    ['MMMMMM', 'MWWWWM', 'MWDDWM', 'MWDDWM', 'MWWWWM', '.MWWM.', '..MM..'],
    2
  );
};

const writer: Painter = (stage) => {
  const { brush, top } = stage;
  body(stage);
  brush.art(5, top + 9, [
    '.DDMMDDMMDDMMDDMMDDMM.',
    'MDDMMDDMMDDMMDDMMDDMMD',
    '....DDMM..............',
    '....DDMM..............',
    '....DDMM..............',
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
