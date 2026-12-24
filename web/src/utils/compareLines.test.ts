import { describe, expect, it } from 'vitest';

import { compareLines } from './compareLines';

const show = (before: string, after: string) =>
  compareLines(before, after).map(
    ({ kind, text }) => `${{ same: ' ', gone: '-', new: '+' }[kind]}${text}`
  );

describe('compareLines', () => {
  it('shows only what changed, with lines around it', () => {
    expect(show('a\nb\nc\nd\ne\nf\ng', 'a\nb\nc\nd\nX\nY\nf\ng')).toEqual([
      ' b',
      ' c',
      ' d',
      '-e',
      '+X',
      '+Y',
      ' f',
      ' g',
    ]);
  });
  it('treats a new file as all new', () => {
    expect(show('', 'a\nb')).toEqual(['+a', '+b']);
  });
  it('does not count a repeated line twice', () => {
    expect(show('a\na', 'a\na\na')).toEqual([' a', ' a', '+a']);
  });
  it('ignores Windows line endings', () => {
    expect(show('a\r\nb', 'a\nc')).toEqual([' a', '-b', '+c']);
  });
});
