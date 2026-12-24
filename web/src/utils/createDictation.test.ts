import { describe, expect, it, vi } from 'vitest';

import { createDictation } from './createDictation';

const RATE = 16_000;
const second = (level = 0.1) => new Float32Array(RATE).fill(level);
const fail = (error: unknown) => {
  throw error;
};
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('createDictation', () => {
  it('hears the same stretch again as it grows', async () => {
    const texts: string[] = [];
    const lengths: number[] = [];
    const dictation = createDictation(
      async (audio) => {
        lengths.push(audio.length / RATE);
        return `${audio.length / RATE}s`;
      },
      (text) => texts.push(text)
    );
    dictation.hear(second(), fail);
    await settle();
    dictation.hear(second(), fail);
    await settle();
    await dictation.finish();
    expect(lengths).toEqual([1, 2, 2]);
    expect(texts.at(-1)).toBe('2s');
  });

  it('settles older words at a pause and never loses any sound', async () => {
    let heard = 0;
    const texts: string[] = [];
    const dictation = createDictation(
      async (audio) => {
        heard = audio.length;
        return 'words';
      },
      (text) => texts.push(text)
    );
    const cut: number[] = [];
    for (let i = 0; i < 14; i += 1) {
      dictation.hear(second(i === 7 ? 0 : 0.1), fail);
      await settle();
      if (texts.at(-1) === 'words' && heard < i * RATE) cut.push(heard);
    }
    await dictation.finish();
    expect(texts.at(-1)).toBe('words words');
    expect((cut[0] ?? 0) + heard).toBe(14 * RATE);
  });

  it('does not ask about silence', async () => {
    const transcribe = vi.fn(async () => 'Thank you.');
    const dictation = createDictation(transcribe, () => undefined);
    dictation.hear(second(0), fail);
    await dictation.finish();
    expect(transcribe).not.toHaveBeenCalled();
  });
});
