export const SPEEDS = [0.5, 1, 2, 4] as const;

export type PlayerState = {
  /** How many items can be seen. */
  shown: number;
  isPlaying: boolean;
  speed: (typeof SPEEDS)[number];
};
export const AT_START: PlayerState = { shown: 0, isPlaying: false, speed: 1 };

/** Between two items, at normal speed. */
const EVERY = 1500;

/** Shows one more item each time. What they are is up to the page. */
export const createPlayer = (onChange: (now: PlayerState) => void) => {
  let now = AT_START;
  let count = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const change = (next: Partial<PlayerState>) => {
    now = { ...now, ...next };
    clearTimeout(timer);
    if (now.isPlaying) timer = setTimeout(showNext, EVERY / now.speed);
    onChange(now);
  };
  const showNext = () => {
    const shown = now.shown + 1;
    change({ shown, isPlaying: shown < count });
  };

  return {
    /** From the start, the first item is there at once. */
    play: (items: number) => {
      count = items;
      const isFresh = now.shown === 0 || now.shown >= count;
      const shown = isFresh ? Math.min(1, count) : now.shown;
      change({ shown, isPlaying: shown < count });
    },
    pause: () => change({ isPlaying: false }),
    setSpeed: (speed: PlayerState['speed']) => change({ speed }),
  };
};
