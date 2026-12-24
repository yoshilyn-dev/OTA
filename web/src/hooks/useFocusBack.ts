import { useLayoutEffect, useRef } from 'react';

/** A button that is disabled while it works loses the keyboard focus. */
export const useFocusBack = (isPending: boolean) => {
  const had = useRef<Element | null>(null);

  useLayoutEffect(() => {
    if (isPending) {
      had.current = document.activeElement;
      return;
    }
    const isLost = document.activeElement === document.body;
    if (isLost && had.current instanceof HTMLElement) had.current.focus();
    had.current = null;
  }, [isPending]);
};
