import { expect, it } from 'vitest';

import { nameAgent } from './nameAgent';

it('makes a file name readable', () => {
  expect(nameAgent('project-manager')).toBe('Project manager');
  expect(nameAgent('qa')).toBe('Qa');
});
