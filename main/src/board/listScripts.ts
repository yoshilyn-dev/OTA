const SCRIPT =
  /(?:^|[\n;&|(])[ \t]*([^\s;&|(]+)[^\n;&|(]*<<-?\s*(['"]?)(\w+)\2[^\n]*\n([\s\S]*?)\n\s*\3(?=\n|\)|$)/g;
const RUNS = /^((ba|z)?sh|node|deno|bun|python[\d.]*|py|perl|ruby|php)$/;

type Script = { name: string; text: string };

/** The scripts that are written in the command itself, after `<<EOF`. */
export const listScripts = (command: string): Script[] =>
  [...command.matchAll(SCRIPT)].flatMap(([, path = '', , , text = '']) => {
    const name = path.split(/[\\/]/).at(-1)?.toLowerCase() ?? '';
    return RUNS.test(name) ? [{ name, text }] : [];
  });
