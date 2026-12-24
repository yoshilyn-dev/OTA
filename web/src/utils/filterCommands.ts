import type { CommandSchema } from '~shared/contract';

export const filterCommands = (
  commands: CommandSchema[],
  text: string
): CommandSchema[] => {
  const typed = text.match(/^\/(\S*)$/)?.[1]?.toLowerCase();
  if (typed === undefined) return [];
  const hits = commands.filter(({ name }) =>
    name.toLowerCase().includes(typed)
  );
  const starts = ({ name }: CommandSchema) =>
    name.toLowerCase().startsWith(typed) ? 0 : 1;
  return hits.toSorted((a, b) => starts(a) - starts(b));
};
