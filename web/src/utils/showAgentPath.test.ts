import { describe, expect, it } from 'vitest';

import { showAgentPath } from './showAgentPath';

describe('showAgentPath', () => {
  it('leaves out what you know already', () => {
    expect(
      showAgentPath({
        path: 'D:\\personal\\shop\\.claude\\agents\\backend.md',
        scope: 'project',
      })
    ).toBe('.claude/agents/backend.md');
    expect(
      showAgentPath({
        path: 'C:\\Users\\Me\\.claude\\agents\\reader.md',
        scope: 'user',
      })
    ).toBe('~/.claude/agents/reader.md');
  });
  it('keeps a short or strange one', () => {
    expect(
      showAgentPath({ path: '.claude/agents/a.md', scope: 'project' })
    ).toBe('.claude/agents/a.md');
    expect(showAgentPath({ path: 'agents/a.md', scope: 'project' })).toBe(
      'agents/a.md'
    );
  });
});
