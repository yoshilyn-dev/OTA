const POINTS = 32;
const HEIGHT = 46;

export const createArc = (x: number, y: number): string[] =>
  Array.from({ length: POINTS + 1 }, (_, index) => {
    const done = index / POINTS;
    const left = (1 - done) ** 3;
    const height = Math.sin(Math.PI * done) * HEIGHT;
    return `translate(${(x * left).toFixed(1)}px, ${(y * left - height).toFixed(1)}px)`;
  });
