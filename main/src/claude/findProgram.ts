import { createRequire } from 'node:module';

const PROGRAM = '@anthropic-ai/claude-agent-sdk-win32-x64/claude.exe';

/** Windows cannot start a program inside `app.asar`, so it is kept beside it. */
export const findProgram = () =>
  createRequire(import.meta.url)
    .resolve(PROGRAM)
    .replace(/(?<=[\\/])app\.asar(?=[\\/])/, 'app.asar.unpacked');
