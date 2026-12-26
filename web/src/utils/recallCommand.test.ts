import { describe, expect, it } from 'vitest';

import { recallCommand } from './recallCommand';

const commands = [
  { id: 'a', command: 'npm install' },
  { id: 'b', command: 'npm test' },
];
const typing = { text: 'git st', back: 0, typed: '' };

describe('recallCommand', () => {
  it('goes back from the newest, and stops at the oldest', () => {
    const first = recallCommand(commands, typing, 1);
    expect(first.text).toBe('npm test');
    const second = recallCommand(commands, first, 1);
    expect(second.text).toBe('npm install');
    expect(recallCommand(commands, second, 1)).toEqual(second);
  });
  it('comes back to what you were typing', () => {
    const first = recallCommand(commands, typing, 1);
    const second = recallCommand(commands, first, 1);
    const down = recallCommand(commands, second, -1);
    expect(down.text).toBe('npm test');
    expect(recallCommand(commands, down, -1).text).toBe('git st');
  });
  it('leaves the line alone when there is nowhere to go', () => {
    expect(recallCommand([], typing, 1)).toEqual(typing);
    expect(recallCommand(commands, typing, -1)).toEqual(typing);
  });
});
