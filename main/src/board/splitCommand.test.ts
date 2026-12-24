import { expect, it } from 'vitest';

import { splitCommand } from './splitCommand';

const words = (command: string) =>
  splitCommand(command).map((part) => part.words.join('|'));

it('takes a command line apart', () => {
  expect(words('cd web && npm test; ls')).toEqual(['cd|web', 'npm|test', 'ls']);
  expect(words('echo "a && b" > ../x 2>&1')).toEqual([
    'echo|a && b|../x|2',
    '1',
  ]);
  expect(words(`grep "it's" 'a b'c`)).toEqual([`grep|it's|a bc`]);
  expect(words("cat > a.ts <<'EOF' && ls\nimport '../b'\nEOF\npwd")).toEqual([
    'cat|a.ts',
    'ls',
    'pwd',
  ]);
  expect(words('')).toEqual([]);
  expect(words('echo "say \\"hi; you\\"" && ls')).toEqual([
    'echo|say "hi; you"',
    'ls',
  ]);
  expect(words('ls "a\\\\" D:\\\\my\\shop')).toEqual(['ls|a\\|D:\\\\my\\shop']);
  const parts = splitCommand('ls "D:\\my\\"; echo "a `"b; c"', '`');
  expect(parts.map((part) => part.words)).toEqual([
    ['ls', 'D:\\my\\'],
    ['echo', 'a "b; c'],
  ]);
});

it('takes out what runs inside a word', () => {
  expect(words('echo "a $(git push) b" && ls')).toEqual([
    'git|push',
    'echo|a $() b',
    'ls',
  ]);
  expect(words('echo `git push`; ls $(pwd)')).toEqual([
    'git|push',
    'echo|$()',
    'pwd',
    'ls|$()',
  ]);
  expect(words('x -m "fix: \\`a\\` \\$(b)" && ls')).toEqual([
    'x|-m|fix: `a` $(b)',
    'ls',
  ]);
  expect(words(`echo '$(git push)'`)).toEqual(['echo|$(git push)']);
});

it('puts a command on two lines together', () => {
  expect(words('git\\\n push && ls')).toEqual(['git|push', 'ls']);
});

it('leaves out comments', () => {
  expect(words("# Let's go; now\nnpm ci # it's fine\nls a#b")).toEqual([
    'npm|ci',
    'ls|a#b',
  ]);
});

it('tells which files are written', () => {
  const [part] = splitCommand('echo hi > a.txt 2>>b.txt < c.txt');
  expect(part?.writes).toEqual(['a.txt', 'b.txt']);
});

it('tells what stands in brackets', () => {
  expect(splitCommand('(cd web && ls); pwd')).toEqual([
    { words: ['cd', 'web'], writes: [], depth: 1 },
    { words: ['ls'], writes: [], depth: 1 },
    { words: ['pwd'], writes: [], depth: 0 },
  ]);
});
