import { resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

const shared = { '~shared': resolve('shared') };

export default defineConfig({
  main: {
    resolve: { alias: shared },
    build: { rollupOptions: { input: resolve('main/src/index.ts') } },
  },
  preload: {
    resolve: { alias: shared },
    build: {
      rollupOptions: {
        input: resolve('preload/index.ts'),
        // A sandboxed window can only load a CommonJS preload.
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    root: 'web',
    resolve: { alias: { ...shared, '~': resolve('web/src') } },
    plugins: [react()],
    server: { port: 5273, strictPort: true },
    build: { rollupOptions: { input: resolve('web/index.html') } },
  },
});
