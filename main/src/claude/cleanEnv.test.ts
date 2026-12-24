import { describe, expect, it } from 'vitest';

import { cleanEnv } from './cleanEnv';

describe('cleanEnv', () => {
  it('drops API keys and what another Claude session left behind', () => {
    const env = {
      ANTHROPIC_API_KEY: 'x',
      ANTHROPIC_BASE_URL: 'x',
      CLAUDE_CODE_USE_BEDROCK: '1',
      CLAUDECODE: '1',
      CLAUDE_CONFIG_DIR: 'C:/claude',
      Path: 'C:/bin',
    };
    expect(cleanEnv(env)).toEqual({
      CLAUDE_CONFIG_DIR: 'C:/claude',
      Path: 'C:/bin',
    });
  });
});
