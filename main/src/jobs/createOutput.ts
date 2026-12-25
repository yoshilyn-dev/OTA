import { stripVTControlCharacters } from 'node:util';

const MOST_LINES = 1000;
const MOST_WIDTH = 2000;
const MOST_UNREAD = 500_000;
/** The code of a color or a link can be cut in half between two pieces. */
const UNFINISHED =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: that is how they start
  /\u001b(?:\[[\d;?]*|\][^\u0007\u001b\r\n]{0,2000}\u001b?)?$/;

/** Keeps the end of what a program says, as plain text. */
export const createOutput = () => {
  let lines = [''];
  let dropped = 0;
  let unread = '';
  let isBack = false;

  const write = (text: string) => {
    // A progress bar goes back to the start and writes over its own line.
    const line = isBack ? '' : (lines.at(-1) ?? '');
    isBack = false;
    lines[lines.length - 1] = (line + text).slice(0, MOST_WIDTH);
  };
  const catchUp = () => {
    const rest = UNFINISHED.exec(unread)?.[0] ?? '';
    const text = unread.slice(0, unread.length - rest.length);
    unread = rest;
    for (const piece of stripVTControlCharacters(text).split(/([\r\n])/)) {
      if (piece === '\n') {
        const isFirst = !dropped && lines.length === 1 && !lines[0];
        if (!isFirst) lines.push('');
        isBack = false;
      } else if (piece === '\r') isBack = true;
      else if (piece) write(piece);
    }
    const over = Math.max(0, lines.length - MOST_LINES);
    lines = lines.slice(over);
    dropped += over;
  };

  return {
    add: (part: string) => {
      unread += part;
      if (unread.length < 2 * MOST_UNREAD) return;
      // Going through all that an endless command says would block the app.
      unread = unread.slice(-MOST_UNREAD);
      dropped += lines.length;
      lines = [''];
      isBack = false;
    },
    read: () => {
      catchUp();
      const end = lines.findLastIndex((line) => line.trim()) + 1;
      return { lines: lines.slice(0, end), dropped };
    },
  };
};
