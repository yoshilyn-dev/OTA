import type { PermissionUpdate } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from 'vitest';

import { describeAsk, pickLasting } from './describeAsk';

const allow = (ruleContent?: string): PermissionUpdate => ({
  type: 'addRules',
  rules: [{ toolName: 'Bash', ruleContent }],
  behavior: 'allow',
  destination: 'session',
});
const changeMode: PermissionUpdate = {
  type: 'setMode',
  mode: 'bypassPermissions',
  destination: 'session',
};

const describeIt = (tool: string, input: object, details = {}) =>
  describeAsk('1', tool, { ...input }, details, 'D:\\shop');

describe('describeAsk', () => {
  it('shows the exact command and what always would allow', () => {
    const input = { command: 'npm test', description: 'Run the tests' };
    const suggestions = [allow('npm test:*')];
    expect(describeIt('Bash', input, { suggestions })).toEqual({
      id: '1',
      kind: 'permission',
      title: 'Run a command',
      detail: 'npm test',
      about: 'Run the tests',
      always: 'Run any command that starts with "npm test"',
    });
  });
  it('does not offer always when nothing lasting is suggested', () => {
    const ask = describeIt('Bash', {}, { suggestions: [changeMode] });
    expect(ask).toMatchObject({ always: null });
  });
  it('says when a path is outside the project, and only then', () => {
    const about = (blockedPath: string) =>
      describeIt('Bash', { command: 'rm a' }, { blockedPath });
    expect(about('D:\\shop\\a')).toMatchObject({ about: '' });
    expect(about('D:\\other\\a')).toMatchObject({
      about: 'Outside this folder: D:\\other\\a',
    });
  });
  it('says when an edit changes every place', () => {
    const edit = { file_path: 'a', old_string: 'b', new_string: 'c' };
    const { detail } = describeIt('Edit', { ...edit, replace_all: true }) as {
      detail: string;
    };
    expect(detail).toContain('Replace everywhere:');
  });
  it('passes on questions without extra fields', () => {
    const options = [{ label: 'Red', description: 'Warm', preview: '<b>' }];
    const questions = [{ question: 'Which?', header: 'Color', options }];
    const ask = describeIt('AskUserQuestion', { questions });
    expect(ask).toEqual({
      id: '1',
      kind: 'question',
      questions: [
        {
          question: 'Which?',
          header: 'Color',
          multiSelect: false,
          options: [{ label: 'Red', description: 'Warm' }],
        },
      ],
    });
  });
});

describe('pickLasting', () => {
  it('saves rules in the project, never a mode or a whole folder', () => {
    const openFolder: PermissionUpdate = {
      type: 'addDirectories',
      directories: ['D:\\other'],
      destination: 'session',
    };
    const kept = pickLasting([changeMode, openFolder, allow('ls')]);
    expect(kept).toEqual([{ ...allow('ls'), destination: 'localSettings' }]);
  });
});
