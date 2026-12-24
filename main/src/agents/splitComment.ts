export const splitComment = (line: string): [value: string, rest: string] => {
  const [, quoted, after] =
    line.match(/^("(?:\\.|[^"\\])*"|'(?:''|[^'])*')(\s+#.*|\s*)$/) ?? [];
  if (quoted) return [quoted, after?.trimEnd() ?? ''];
  const at = line.search(/(^|\s+)#/);
  return at < 0
    ? [line.trimEnd(), '']
    : [line.slice(0, at), line.slice(at).trimEnd()];
};
