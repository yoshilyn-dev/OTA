import { describe, expect, it } from 'vitest';

import { encodeWav } from './encodeWav';

describe('encodeWav', () => {
  it('writes a 16-bit mono header and clips loud samples', () => {
    const wav = encodeWav(new Float32Array([0, 1, -2]));
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.readUInt32LE(24)).toBe(16_000);
    expect(wav.readUInt32LE(40)).toBe(6);
    expect([44, 46, 48].map((at) => wav.readInt16LE(at))).toEqual([
      0, 32_767, -32_767,
    ]);
  });
});
