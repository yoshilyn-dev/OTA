import { type ChildProcess, spawn } from 'node:child_process';

import type { Options } from '@anthropic-ai/claude-agent-sdk';

type Track = <T extends ChildProcess>(child: T) => T;

const LAST_WORDS = 600;

export const createProgram = (track: Track) => {
  let words = '';
  const start: Options['spawnClaudeCodeProcess'] = ({
    command,
    args,
    signal,
    ...where
  }) => {
    const child = track(
      spawn(command, args, {
        ...where,
        signal,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      })
    );
    child.stderr.setEncoding('utf8').on('data', (part) => {
      words = (words + part).slice(-LAST_WORDS);
    });
    return child;
  };
  return { start, lastWords: () => words.trim() };
};
