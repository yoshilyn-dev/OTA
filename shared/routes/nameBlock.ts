import { nameAgent } from '../nameAgent';
import { DONE, START } from '../steps';

import { readBlockId } from './readBlockId';

export const nameBlock = (id: string): string => {
  if (id === START) return 'New tickets';
  if (id === DONE) return 'Done';
  return nameAgent(readBlockId(id).agent ?? 'anybody');
};
