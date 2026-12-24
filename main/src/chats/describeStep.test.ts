import { describe, expect, it } from 'vitest';

import { describeStep } from './describeStep';

const PROJECT = 'D:\\shop';

describe('describeStep', () => {
  it('shortens files inside the project only', () => {
    const inside = { file_path: 'D:\\shop\\src\\app.ts' };
    const outside = { file_path: 'D:\\other\\app.ts' };
    expect(describeStep('Read', inside, PROJECT).detail).toBe('src/app.ts');
    expect(describeStep('Read', outside, PROJECT).detail).toBe(
      'D:\\other\\app.ts'
    );
  });
  it('shows what an edit replaced', () => {
    const input = { file_path: 'a.ts', old_string: 'one', new_string: 'two' };
    expect(describeStep('Edit', input, PROJECT).change).toEqual({
      before: 'one',
      after: 'two',
    });
  });
  it('names the server of a connected tool', () => {
    expect(describeStep('mcp__github__list_issues', {}, PROJECT)).toEqual({
      label: 'Use github',
      detail: 'list_issues',
    });
  });
  it('copes with tools it does not know', () => {
    expect(describeStep('Brew', { description: 4 }, PROJECT)).toEqual({
      label: 'Use Brew',
      detail: '',
    });
  });
});
