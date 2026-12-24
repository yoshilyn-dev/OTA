export type Part = {
  words: string[];
  writes: string[];
  depth: number;
};

const HEREDOC = /<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g;

export const splitCommand = (command: string, mark = '\\'): Part[] => {
  const text = command.replace(HEREDOC, '$3');
  const isPowerShell = mark === '`';
  const escapes = isPowerShell ? `"'\`$` : `"'\\\`$`;
  const parts: Part[] = [];
  let words: string[] = [];
  let writes: string[] = [];
  let isTarget = false;
  let word: string | null = null;
  let quote = '';
  let depth = 0;
  const endWord = () => {
    if (word === null) return;
    words.push(word);
    if (isTarget) writes.push(word);
    isTarget = false;
    word = null;
  };
  /** What stands in `$(…)` or in backticks is a command of its own. */
  const readInner = (start: number, isTicks: boolean) => {
    let open = 1;
    let end = start;
    for (; end < text.length; end += 1) {
      const letter = text[end] ?? '';
      if (letter === mark) end += 1;
      else if (isTicks && letter === '`') open = 0;
      else if (!isTicks && letter === '(') open += 1;
      else if (!isTicks && letter === ')') open -= 1;
      if (!open) break;
    }
    const inner = splitCommand(text.slice(start, end), mark);
    parts.push(...inner.map((p) => ({ ...p, depth: p.depth + depth + 1 })));
    word = `${word ?? ''}$()`;
    return end;
  };
  const endPart = () => {
    endWord();
    if (words.length) parts.push({ words, writes, depth });
    words = [];
    writes = [];
    isTarget = false;
  };
  for (let i = 0; i < text.length; i += 1) {
    const letter = text[i] ?? '';
    const next = text[i + 1] ?? '';
    if (letter === mark && /^\r?\n/.test(text.slice(i + 1, i + 3))) {
      i += next === '\r' ? 2 : 1;
    } else if (letter === mark && quote !== "'" && escapes.includes(next)) {
      const isQuote = next !== mark;
      word = (word ?? '') + (isQuote || quote ? next : letter + next);
      i += 1;
    } else if (quote !== "'" && letter === '$' && next === '(') {
      i = readInner(i + 2, false);
    } else if (quote !== "'" && letter === '`' && !isPowerShell) {
      i = readInner(i + 1, true);
    } else if (quote) {
      if (letter === quote) quote = '';
      else word = (word ?? '') + letter;
    } else if (letter === '"' || letter === "'") {
      quote = letter;
      word ??= '';
    } else if (letter === '#' && word === null) {
      while (i + 1 < text.length && text[i + 1] !== '\n') i += 1;
    } else if (
      /[;&|\n]/.test(letter) ||
      (isPowerShell && /[{}]/.test(letter))
    ) {
      endPart();
    } else if (letter === '(') {
      endPart();
      depth += 1;
    } else if (letter === ')') {
      endPart();
      depth = Math.max(0, depth - 1);
    } else if (/[\s<>]/.test(letter)) {
      endWord();
      if (letter === '>') isTarget = true;
    } else {
      word = (word ?? '') + letter;
    }
  }
  endPart();
  return parts;
};
