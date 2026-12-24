import { describe, expect, it } from 'vitest';

import { readMay, writeMay } from './allowTools';

describe('readMay', () => {
  it('reads what the tools allow', () => {
    expect(readMay(['Read', 'Bash', 'WebSearch'], [])).toEqual(['read', 'run']);
    expect(readMay(null, [])).toEqual(['read', 'edit', 'run']);
    expect(readMay(null, ['Bash', 'PowerShell'])).toEqual(['read', 'edit']);
    expect(readMay([], [])).toEqual([]);
  });
});

describe('writeMay', () => {
  it('changes only the tools behind the boxes', () => {
    const tools = ['Read', 'Bash', 'WebSearch'];
    expect(writeMay(tools, ['read', 'edit'])).toEqual([
      'Read',
      'Edit',
      'Write',
      'WebSearch',
    ]);
  });
  it('keeps "everything" without a list', () => {
    expect(writeMay(null, ['read', 'edit', 'run'])).toBeNull();
    expect(writeMay(null, ['read'])).toEqual(['Read', 'Grep', 'Glob']);
    expect(writeMay(['Read'], [])).toEqual([]);
  });
});
