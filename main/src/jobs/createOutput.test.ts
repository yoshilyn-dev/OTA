import { describe, expect, it } from 'vitest';

import { createOutput } from './createOutput';

const read = (...parts: string[]) => {
  const output = createOutput();
  for (const part of parts) {
    output.add(part);
    output.read();
  }
  return output.read();
};

describe('createOutput', () => {
  it('puts the pieces together', () => {
    expect(read('\n a', 'b\n\nc', '\n\n').lines).toEqual([' ab', '', 'c']);
    expect(read().lines).toEqual([]);
  });
  it('leaves out colors, also when a piece ends in the middle of one', () => {
    const parts = ['\u001b[32mok\u001b[39m \u001b[3', '1mno\u001b[0m'];
    expect(read(...parts).lines).toEqual(['ok no']);
  });
  it('leaves out the code of a link, also in pieces', () => {
    const link = '\u001b]8;;http://a.b/c\u0007here\u001b]8;;\u0007!';
    expect(read(...link).lines).toEqual(['here!']);
    expect(read(link).lines).toEqual(['here!']);
  });
  it('still shows what comes after a code that never ends', () => {
    const output = createOutput();
    output.add('one\n\u001b]0;title\nlast words\n');
    expect(output.read().lines.at(-1)).toBe('last words');
  });
  it('shows a progress bar as one line', () => {
    const { lines } = read('10%\r', '50%', '\r100%\nready');
    expect(lines).toEqual(['100%', 'ready']);
  });
  it('knows line ends of Windows, also in two pieces', () => {
    expect(read('one\r\ntwo\r', '\nthree').lines).toEqual([
      'one',
      'two',
      'three',
    ]);
  });
  it('keeps the last thousand lines, and how many came before', () => {
    const all = Array.from({ length: 1500 }, (_, index) => `line ${index}`);
    const { lines, dropped } = read(...all.map((line) => `${line}\n`));
    expect(lines.at(-1)).toBe('line 1499');
    expect(lines[0]).toBe(`line ${dropped}`);
    expect(read('one').dropped).toBe(0);
  });
  it('cuts an endless line', () => {
    expect(read('x'.repeat(9000), 'y').lines).toEqual(['x'.repeat(2000)]);
  });
  it('counts on after it skipped something, and leaves no gap', () => {
    const output = createOutput();
    let count = 0;
    const say = (lines: number) => {
      for (let i = 0; i < lines; i += 1) {
        output.add(`${count} ${'x'.repeat(600)}\n`);
        count += 1;
      }
    };
    say(1500);
    const before = output.read();
    const last = before.dropped + before.lines.length - 1;
    say(3000);
    const { lines, dropped } = output.read();
    expect(dropped).toBeGreaterThan(last);
    const numbers = lines.slice(1).map((line) => Number.parseInt(line, 10));
    expect(numbers.at(-1)).toBe(count - 1);
    expect(numbers.at(-1)).toBe((numbers[0] ?? 0) + numbers.length - 1);
  });
  it('skips ahead when a command says more than anybody can read', () => {
    const output = createOutput();
    const part = `${'x'.repeat(99)}\n`.repeat(1000);
    const before = performance.now();
    for (let i = 0; i < 2000; i += 1) output.add(part);
    output.add('the end');
    const { lines, dropped } = output.read();
    expect(performance.now() - before).toBeLessThan(2000);
    expect(lines.at(-1)).toBe('the end');
    expect(lines.length).toBeLessThanOrEqual(1000);
    expect(dropped).toBeGreaterThan(0);
  });
});
