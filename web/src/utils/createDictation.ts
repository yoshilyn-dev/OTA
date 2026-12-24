import { findPause } from './findPause';
import { hasVoice } from './hasVoice';

const BURST = 16_000;

const joinSamples = (parts: Float32Array[]) => {
  const all = new Float32Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};

const joinText = (...texts: string[]) => texts.filter(Boolean).join(' ');

/** The latest stretch is heard again, so its words can still change. */
export const createDictation = (
  transcribe: (audio: Float32Array<ArrayBuffer>) => Promise<string>,
  onText: (text: string) => void
) => {
  let parts: Float32Array[] = [];
  let unheard = 0;
  let settled = '';
  let working: Promise<void> | undefined;

  const listen = async (audio: Float32Array<ArrayBuffer>) =>
    hasVoice(audio) ? transcribe(audio) : '';

  const burst = async () => {
    const taken = parts.length;
    const audio = joinSamples(parts);
    unheard = 0;
    const pause = findPause(audio);
    const text = await listen(pause ? audio.slice(0, pause) : audio);
    if (pause) {
      settled = joinText(settled, text);
      parts = [audio.slice(pause), ...parts.slice(taken)];
      onText(settled);
    } else {
      onText(joinText(settled, text));
    }
  };

  return {
    hear: (chunk: Float32Array, onError: (error: unknown) => void) => {
      parts.push(chunk);
      unheard += chunk.length;
      if (working || unheard < BURST) return;
      working = burst()
        .catch(onError)
        .finally(() => {
          working = undefined;
        });
    },
    finish: async () => {
      await working;
      onText(joinText(settled, await listen(joinSamples(parts))));
    },
  };
};
