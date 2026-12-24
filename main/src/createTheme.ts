import { type BrowserWindow, nativeTheme } from 'electron';
import { z } from 'zod';

import { createStore } from './createStore';

/** The page's `--paper` in both themes, as Electron writes it. */
const LIGHT = '#FFFFFF';
const DARK = '#222221';

const themeSchema = z.enum(['system', 'light', 'dark']);

/** The window is there before the page, so it keeps the theme you chose too. */
export const createTheme = async (file: string) => {
  const store = createStore(file, themeSchema, 'system');
  // The title bar follows this, and so does `shouldUseDarkColors`.
  nativeTheme.themeSource = await store.read();
  const findBackground = () => (nativeTheme.shouldUseDarkColors ? DARK : LIGHT);

  return {
    findBackground,
    follow: (window: BrowserWindow) => {
      nativeTheme.on('updated', () => {
        if (!window.isDestroyed()) window.setBackgroundColor(findBackground());
      });
      // The page only names a color once you chose a theme.
      window.webContents.on('did-change-theme-color', (_, color) => {
        const theme = !color ? 'system' : color === DARK ? 'dark' : 'light';
        nativeTheme.themeSource = theme;
        store.change(() => theme).catch(console.error);
      });
    },
  };
};
