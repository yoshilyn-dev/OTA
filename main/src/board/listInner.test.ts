import { expect, it } from 'vitest';

import { listInner } from './listInner';

const list = (line: string) => {
  const words = line.split(' ');
  return listInner(words[0] ?? '', words);
};

it('finds the command inside a command', () => {
  expect(list('cmd /c git push')).toEqual(['git push']);
  expect(list('bash -lc ls')).toEqual(['ls']);
  expect(list('powershell -exec bypass -c git push')).toEqual(['git push']);
  expect(list('pwsh -NoProfile git push')).toEqual(['git push']);
  expect(list('eval git push')).toEqual(['git push']);
  expect(list('start-process git -ArgumentList push,-f')).toEqual([
    'git push -f',
  ]);
  expect(list('find . -name a -exec git push')).toEqual(['git push']);
  expect(list('find . -name git')).toEqual([]);
  expect(list('git push')).toEqual([]);
});
