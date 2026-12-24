import { MISSED, MISSED_ID } from './describeMissed';

import type { ChatItem } from '~shared/contract';

export const readMissed = (id: string, text = ''): ChatItem[] => {
  const output = text.match(MISSED)?.[2];
  if (!output) return [];
  return [
    {
      id: `${id}${MISSED_ID}`,
      kind: 'step',
      label: 'Told Claude',
      detail: 'what was said in the other window',
      state: 'done',
      output,
    },
  ];
};
