import { expect, it } from 'vitest';

import { describeTicketHow } from './describeTicketHow';

it('says only what you chose for the ticket', () => {
  expect(describeTicketHow({ model: null, effort: null })).toBe('');
  expect(describeTicketHow({ model: 'opus', effort: null })).toBe('Opus');
  expect(describeTicketHow({ model: 'opus', effort: 'xhigh' })).toBe(
    'Opus, extra high effort'
  );
  expect(describeTicketHow({ model: null, effort: 'low' })).toBe('low effort');
});
