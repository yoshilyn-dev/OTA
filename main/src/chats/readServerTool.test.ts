import { describe, expect, it } from 'vitest';

import { readServerTool } from './readServerTool';

describe('readServerTool', () => {
  it('splits the server from the tool', () => {
    expect(readServerTool('mcp__claude_ai_Canva__get__assets')).toEqual({
      server: 'claude_ai_Canva',
      name: 'get__assets',
    });
  });
  it('leaves other tools alone', () => {
    expect(readServerTool('Bash')).toBeNull();
  });
});
