import { describe, expect, it } from 'vitest';

import { nameDay } from './nameDay';

const at = (text: string) => new Date(text).getTime();
const NOW = at('2026-12-23T09:00');

describe('nameDay', () => {
  it('counts by calendar day, not by hours', () => {
    expect(nameDay(at('2026-12-23T00:01'), NOW)).toBe('Today');
    expect(nameDay(at('2026-12-22T23:59'), NOW)).toBe('Yesterday');
    expect(nameDay(at('2026-12-21T23:59'), NOW)).toBe('Monday 21 December');
  });
  it('can be short', () => {
    expect(nameDay(at('2026-12-01T10:00'), NOW, 'short')).toBe('1 Dec');
  });
  it('adds the year when it is another one', () => {
    expect(nameDay(at('2025-12-01T10:00'), NOW, 'short')).toBe('1 Dec 2025');
  });
});
