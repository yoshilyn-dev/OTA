import { type MouseEvent, useLayoutEffect, useRef } from 'react';

const TOO_SOON = 500;

/** A click right after a change was meant for what stood there before. */
export const useSteadyClicks = (shown: string) => {
  const changedAt = useRef(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: something else is shown
  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [shown]);

  return (event: MouseEvent) => {
    if (performance.now() - changedAt.current > TOO_SOON) return;
    event.preventDefault();
    event.stopPropagation();
  };
};
