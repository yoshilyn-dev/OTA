import { describe, expect, it } from 'vitest';

import { readFrontmatter } from './readFrontmatter';
import { writeFrontmatter } from './writeFrontmatter';

const FILE = `---
name: backend
# yours
tools:
  - Read
  - Bash
color:   blue
model: opus
---

Work: hard.
`;

describe('writeFrontmatter', () => {
  it('changes only the fields it is given', () => {
    const next = writeFrontmatter(FILE, {
      tools: 'Read',
      model: null,
      effort: 'high',
    });
    expect(next).toBe(`---
name: backend
# yours
tools: Read
color:   blue
effort: high
---

Work: hard.
`);
  });
  it('keeps comments and empty lines around a changed field', () => {
    const file = `---
name: backend

# Which one is best?
model: opus # the smart one

tools: # only these
  - Read

# not yet
  - Bash
description: >
  Builds.

  # really

color: blue
---
`;
    const changes = { model: 'haiku', tools: 'Read', description: 'New' };
    expect(writeFrontmatter(file, changes)).toBe(`---
name: backend

# Which one is best?
model: haiku # the smart one

tools: Read # only these
# not yet
description: New

color: blue
---
`);
  });
  it('gives back the same file without changes', () => {
    expect(writeFrontmatter(FILE, {})).toBe(FILE);
    const windows = FILE.replaceAll('\n', '\r\n');
    expect(writeFrontmatter(windows, {})).toBe(windows);
    expect(writeFrontmatter(windows, { effort: 'low' })).toContain(
      'model: opus\r\neffort: low\r\n---'
    );
  });
  it('quotes what YAML would read as something else', () => {
    const description = 'Checks: "all" of it';
    const next = writeFrontmatter(FILE, { description });
    expect(next).toContain('description: "Checks: \\"all\\" of it"');
    expect(readFrontmatter(next).description).toBe(description);
  });
  it('starts the fields when there are none', () => {
    expect(writeFrontmatter('Work.', { name: 'a' })).toBe(
      '---\nname: a\n---\n\nWork.'
    );
  });
});
