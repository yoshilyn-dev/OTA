import type { Draft } from './readDrafts';

export const isWorthKeeping = (key: string, draft: Draft): boolean =>
  draft.text !== '' ||
  draft.pictures.length > 0 ||
  (draft.how !== null && !key.startsWith('new '));
