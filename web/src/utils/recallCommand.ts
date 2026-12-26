import type { OwnCommand } from './addOwnCommand';

/** `back` counts from the newest command. Zero is the line you were typing. */
export type Line = { text: string; back: number; typed: string };

export const recallCommand = (
  commands: OwnCommand[],
  { text, back, typed }: Line,
  step: 1 | -1
): Line => {
  const next = Math.min(Math.max(back + step, 0), commands.length);
  if (next === back) return { text, back, typed };
  const kept = back ? typed : text;
  return {
    text: next ? (commands.at(-next)?.command ?? kept) : kept,
    back: next,
    typed: kept,
  };
};
