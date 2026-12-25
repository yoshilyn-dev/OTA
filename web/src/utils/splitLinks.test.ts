import { describe, expect, it } from 'vitest';

import { splitLinks } from './splitLinks';

describe('splitLinks', () => {
  it('finds the address of a dev server', () => {
    expect(splitLinks('Local: http://localhost:5173/ ready')).toEqual([
      'Local: ',
      'http://localhost:5173/',
      ' ready',
    ]);
  });
  it('leaves out what only stands next to it', () => {
    expect(splitLinks('see (https://a.b/c?d=1), then http://x:3.')).toEqual([
      'see (',
      'https://a.b/c?d=1',
      '), then ',
      'http://x:3',
      '.',
    ]);
  });
  it('gives back text without links as one piece', () => {
    expect(splitLinks('http is down')).toEqual(['http is down']);
  });
});
