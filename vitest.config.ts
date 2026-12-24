import { resolve } from 'node:path';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '~shared': resolve('shared'), '~': resolve('web/src') } },
  test: { include: ['{main,web,shared}/**/*.test.ts'] },
});
