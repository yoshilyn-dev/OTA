import { describe, expect, it } from 'vitest';

import { nameCommand } from './nameCommand';

describe('nameCommand', () => {
  it('calls a script by its name', () => {
    expect(nameCommand('npm run dev')).toBe('dev');
    expect(nameCommand('pnpm run db:up')).toBe('db:up');
    expect(nameCommand('yarn run "two words"')).toBe('two words');
  });
  it('leaves your own commands as they are', () => {
    expect(nameCommand('npm install zod')).toBe('npm install zod');
    expect(nameCommand('git log "a b"')).toBe('git log "a b"');
  });
});
