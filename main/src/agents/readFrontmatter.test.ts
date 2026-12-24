import { describe, expect, it } from 'vitest';

import { readFrontmatter } from './readFrontmatter';

describe('readFrontmatter', () => {
  it('reads the fields and ignores the text below them', () => {
    const file = '---\nname: backend\neffort: high\n---\n\nmodel: not this';
    expect(readFrontmatter(file)).toEqual({ name: 'backend', effort: 'high' });
  });
  it('handles Windows line endings, quotes and colons in a value', () => {
    const file = '---\r\nname: "qa"\r\ndescription: Checks: all\r\n---\r\n';
    expect(readFrontmatter(file)).toEqual({
      name: 'qa',
      description: 'Checks: all',
    });
  });
  it('reads lists and texts that go on in the lines below', () => {
    const file =
      '---\ntools:\n  - Read\n  - "Bash"\ndescription: >-\n  Builds the\n  server.\nmodel: opus\n---';
    expect(readFrontmatter(file)).toEqual({
      tools: 'Read, Bash',
      description: 'Builds the server.',
      model: 'opus',
    });
  });
  it('leaves out comments', () => {
    const file = `---
name: backend # ours
model: "opus" # the smart one
# effort: high
description: Knows C# and 'it''s'
color: 'it''s # 1' # really
tools: # these
  - Read # to look
---`;
    expect(readFrontmatter(file)).toEqual({
      name: 'backend',
      model: 'opus',
      description: "Knows C# and 'it''s'",
      color: "it's # 1",
      tools: 'Read',
    });
  });
  it('gives nothing for a file without fields', () => {
    expect(readFrontmatter('Just text')).toEqual({});
  });
});
