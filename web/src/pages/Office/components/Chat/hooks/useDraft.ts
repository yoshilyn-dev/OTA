import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
} from 'react';

import { isWorthKeeping } from '~/utils/isWorthKeeping';
import { type Draft, EMPTY_DRAFT, readDrafts } from '~/utils/readDrafts';
import { writeDrafts } from '~/utils/writeDrafts';

const KEY = 'office-drafts';
/** Lives outside React, so a draft survives looking at something else. */
const drafts = readDrafts(localStorage.getItem(KEY));

const save = () => {
  try {
    localStorage.setItem(KEY, writeDrafts(drafts));
  } catch {
    // Too long to keep. It is still there until the app closes.
  }
};

type Change = Partial<Draft> | ((now: Draft) => Partial<Draft>);

export const useDraft = (key: string) => {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const previous = useRef(key);

  useLayoutEffect(() => {
    const kept = drafts.get(previous.current);
    if (previous.current !== key && kept) {
      drafts.delete(previous.current);
      drafts.set(key, kept);
      save();
      redraw();
    }
    previous.current = key;
  }, [key]);

  useEffect(
    () => () => {
      const left = drafts.get(previous.current);
      if (left && !isWorthKeeping(previous.current, left)) {
        drafts.delete(previous.current);
      }
    },
    []
  );

  const change = useCallback(
    (next: Change) => {
      const now = drafts.get(key) ?? EMPTY_DRAFT;
      const changes = typeof next === 'function' ? next(now) : next;
      drafts.set(key, { ...now, ...changes });
      save();
      redraw();
    },
    [key]
  );

  return [drafts.get(key) ?? EMPTY_DRAFT, change] as const;
};
