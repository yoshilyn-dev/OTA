import { describe, expect, it } from 'vitest';

import { readTicketNumber } from './readTicketNumber';

describe('readTicketNumber', () => {
  it('reads a number that stands alone', () => {
    expect(readTicketNumber('512')).toBe(512);
    expect(readTicketNumber(' 7 ')).toBe(7);
  });
  it('is quiet for anything that can not be a ticket', () => {
    for (const typed of ['', '0', '1.5', '-3', '24 dark', 'dark', '1e3']) {
      expect(readTicketNumber(typed)).toBeUndefined();
    }
    expect(readTicketNumber('9'.repeat(30))).toBeUndefined();
  });
});
