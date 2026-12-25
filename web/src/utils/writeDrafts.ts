import { isWorthKeeping } from './isWorthKeeping';
import type { Draft } from './readDrafts';

export const writeDrafts = (drafts: Map<string, Draft>): string =>
  JSON.stringify(
    [...drafts]
      .filter(([key, draft]) => isWorthKeeping(key, { ...draft, pictures: [] }))
      .map(([key, { text, how, ticketHow, plan }]) => [
        key,
        { text, how, ticketHow, plan },
      ])
  );
