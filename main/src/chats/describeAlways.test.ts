import { describe, expect, it } from 'vitest';

import { describeAlways } from './describeAlways';

const say = (toolName: string, ruleContent?: string) =>
  describeAlways([{ toolName, ruleContent }]);

describe('describeAlways', () => {
  it('tells one command from everything that starts like it', () => {
    expect(say('Bash', 'npm test')).toBe('Run "npm test"');
    const wide = 'Run any command that starts with "npm run"';
    expect(say('PowerShell', 'npm run:*')).toBe(wide);
    expect(say('Bash', 'npm run *')).toBe(wide);
  });
  it('names what may happen to files', () => {
    expect(say('Read', '//d/shop/**')).toBe('Read //d/shop/**');
    expect(say('Edit', '/src/**')).toBe('Change /src/**');
  });
  it('does not hide that a whole tool is allowed', () => {
    expect(say('Bash')).toBe('Anything with Bash');
  });
  it('is empty without rules', () => {
    expect(describeAlways([])).toBeNull();
  });
});
