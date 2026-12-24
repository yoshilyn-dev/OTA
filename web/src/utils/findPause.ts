import { measureLoudness } from './measureLoudness';

const RATE = 16_000;
const LONG_ENOUGH = 12 * RATE;
const EARLIEST = 5 * RATE;
const KEEP_AT_END = RATE;
const WINDOW = 0.3 * RATE;

export const findPause = (samples: Float32Array): number => {
  if (samples.length < LONG_ENOUGH) return 0;
  let best = EARLIEST;
  let quietest = Number.POSITIVE_INFINITY;
  const last = samples.length - KEEP_AT_END - WINDOW;
  for (let at = EARLIEST; at <= last; at += WINDOW / 3) {
    const loudness = measureLoudness(samples.subarray(at, at + WINDOW));
    if (loudness < quietest) {
      quietest = loudness;
      best = at;
    }
  }
  return best + WINDOW / 2;
};
