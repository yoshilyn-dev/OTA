import { measureLoudness } from './measureLoudness';

const FRAME = 1600;
const TALKING = 0.01;

/** Whisper invents words when it is given silence, so silence is skipped. */
export const hasVoice = (samples: Float32Array): boolean => {
  for (let at = 0; at < samples.length; at += FRAME) {
    if (measureLoudness(samples.subarray(at, at + FRAME)) > TALKING)
      return true;
  }
  return false;
};
