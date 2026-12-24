import { describe, expect, it } from 'vitest';

import { cleanTranscript } from './cleanTranscript';

describe('cleanTranscript', () => {
  it('keeps only the words', () => {
    const raw = ' [BLANK_AUDIO]\n Add a button.\n (keyboard clicking) ♪';
    expect(cleanTranscript(raw)).toBe('Add a button.');
  });
});
