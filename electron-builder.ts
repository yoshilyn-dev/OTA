import { existsSync } from 'node:fs';
import { join } from 'node:path';

import type { Configuration } from 'electron-builder';

const WHISPER = 'resources/whisper';
const NEEDED = ['ggml-base.en.bin', 'bin/whisper-cli.exe'];

const config: Configuration = {
  // Windows ties the taskbar icon to this name. The app sets the same one.
  appId: 'office',
  productName: 'Office of The Agents',
  files: ['out', 'resources/icon.ico'],
  asarUnpack: ['node_modules/@anthropic-ai/claude-agent-sdk-win32-x64'],
  extraResources: [{ from: WHISPER, to: 'whisper' }],
  win: {
    target: { target: 'nsis', arch: 'x64' },
    icon: 'resources/icon.ico',
  },
  // Nothing has to be compiled, and Office may be running from this folder.
  npmRebuild: false,
  publish: null,
  beforePack: () => {
    const missing = NEEDED.filter((file) => !existsSync(join(WHISPER, file)));
    if (!missing.length) return;
    throw new Error(
      `Voice input needs ${missing.join(' and ')} in ${WHISPER}. The README says where to get the files.`
    );
  },
};

export default config;
