import { useEffect, useRef } from 'react';

/** Each one is Ctrl with the letter it stands under. */
export const useShortcuts = (actions: Record<string, () => void>) => {
  const latest = useRef(actions);
  latest.current = actions;

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const { ctrlKey, altKey, shiftKey, key, repeat } = event;
      if (!ctrlKey || altKey || shiftKey) return;
      const action = latest.current[key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      if (!repeat) action();
    };
    // Before the page itself, which can keep a key to itself.
    addEventListener('keydown', press, true);
    return () => removeEventListener('keydown', press, true);
  }, []);
};
