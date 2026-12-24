import { useLayoutEffect, useSyncExternalStore } from 'react';

import { useStored } from './useStored';

const darkWindows = matchMedia('(prefers-color-scheme: dark)');
const watchWindows = (onChange: () => void) => {
  darkWindows.addEventListener('change', onChange);
  return () => darkWindows.removeEventListener('change', onChange);
};

/** Follows Windows until you choose for yourself. */
export const useDarkMode = () => {
  const [chosen, choose] = useStored<boolean>('office-dark');
  const windows = useSyncExternalStore(watchWindows, () => darkWindows.matches);
  const dark = chosen ?? windows;

  // Before the page is shown, or it would flash.
  useLayoutEffect(() => {
    const page = document.documentElement;
    page.dataset.theme = dark ? 'dark' : 'light';
    // The main process keeps it, to open the window in what you chose.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        chosen === null
          ? ''
          : getComputedStyle(page).getPropertyValue('--paper')
      );
  }, [dark, chosen]);

  return [dark, choose] as const;
};
