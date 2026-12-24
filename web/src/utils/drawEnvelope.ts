const ROWS = [
  '###########',
  '##.......##',
  '#.#.....#.#',
  '#..#...#..#',
  '#...###...#',
  '#.........#',
  '#.........#',
  '###########',
];

export const drawEnvelope = (): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = ROWS[0]?.length ?? 0;
  canvas.height = ROWS.length;
  const context = canvas.getContext('2d');
  ROWS.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      if (!context) return;
      context.fillStyle = pixel === '#' ? '#0e0e0e' : '#f2f2ef';
      context.fillRect(x, y, 1, 1);
    });
  });
  return canvas;
};
