import type { SavedLine } from './readLines';
import { readMessages } from './readMessages';
import { toMessages } from './toMessages';

import type { SpokenSchema } from '~shared/contract';

/** Only what the agent said, and when. */
export const readSpoken = (lines: SavedLine[]): SpokenSchema['lines'] => {
  const spoken = lines.flatMap((line) => {
    const at = Date.parse(line.timestamp ?? '');
    // Without a time it has no place in the order.
    if (Number.isNaN(at)) return [];
    // The project only matters for steps, and those are left out.
    return readMessages(toMessages(line), '').flatMap((item) =>
      item.kind === 'claude' ? [{ id: item.id, at, text: item.text }] : []
    );
  });
  return [...new Map(spoken.map((each) => [each.id, each])).values()];
};
