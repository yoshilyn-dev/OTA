const SHELLS: [RegExp, RegExp][] = [
  [/^(ba|z)?sh$/, /^-[a-z]*c$/],
  [/^(powershell|pwsh)$/, /^-c(o|om|omm|omma|omman|ommand)?$/i],
  [/^cmd$/, /^\/+[ck]$/i],
];
const STARTS = /^(start|saps|start-process)$/;
const SAYS = /^(eval|iex|invoke-expression)$/;

/** The command that another command would run. */
export const listInner = (name: string, words: string[]): string[] => {
  const rest = words.slice(1);
  if (SAYS.test(name)) return [rest.join(' ')];
  if (STARTS.test(name)) {
    const said = rest.filter((word) => !/^-[a-z]+$/i.test(word));
    return [said.join(' ').replaceAll(',', ' ')];
  }
  if (name === 'find') {
    const at = rest.findIndex((word) => /^-(exec|ok)(dir)?$/.test(word));
    return at < 0 ? [] : [rest.slice(at + 1).join(' ')];
  }
  const option = SHELLS.find(([shell]) => shell.test(name))?.[1];
  if (!option) return [];
  const at = rest.findIndex((word) => option.test(word));
  if (at >= 0) return [rest.slice(at + 1).join(' ')];
  return [rest.filter((word) => !word.startsWith('-')).join(' ')];
};
