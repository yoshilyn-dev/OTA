import type { TicketHow } from './fitTicketHow';

import type { HowSchema, ImageSchema } from '~shared/contract';

export type Picture = ImageSchema & { id: string; name: string };

export type Words = { text: string; pictures: Picture[] };

export type Draft = Words & {
  unsent: Words;
  how: HowSchema | null;
  ticketHow: TicketHow;
  plan: boolean | null;
  problem: string;
};

export const EMPTY_DRAFT: Draft = {
  text: '',
  pictures: [],
  unsent: { text: '', pictures: [] },
  how: null,
  ticketHow: { model: null, effort: null },
  plan: null,
  problem: '',
};

export const readDrafts = (saved: string | null): Map<string, Draft> => {
  try {
    const all: [string, Partial<Draft>][] = JSON.parse(saved ?? '[]');
    return new Map(
      all.map(([key, draft]) => [key, { ...EMPTY_DRAFT, ...draft }])
    );
  } catch {
    return new Map();
  }
};
