import { describe, expect, it } from 'vitest';

import { findByTyping } from './findByTyping';

const names = ['Translator', 'Backend', 'Frontend', 'Tester'];

describe('findByTyping', () => {
  it('goes to the next match, and around again', () => {
    expect(findByTyping(names, 't', 0)).toBe(3);
    expect(findByTyping(names, 't', 3)).toBe(0);
  });
  it('goes through every match when one letter is pressed again', () => {
    expect(findByTyping(names, 'tt', 3)).toBe(0);
  });
  it('narrows down as more letters are typed', () => {
    expect(findByTyping(names, 'te', 3)).toBe(3);
  });
  it('stays put when nothing matches', () => {
    expect(findByTyping(names, 'x', 2)).toBe(2);
  });
});
