import { splitComment } from './splitComment';

const HEAD = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/;
const BLOCK = /^[|>][+-]?$/;

const unquote = (value: string) => {
  const [, quote, text = ''] = value.match(/^(['"])(.*)\1$/) ?? [];
  if (!quote) return value;
  return quote === '"'
    ? text.replace(/\\(["\\])/g, '$1')
    : text.replaceAll("''", "'");
};

export const readFrontmatter = (file: string): Record<string, string> => {
  const [, head = ''] = file.match(HEAD) ?? [];
  const fields: Record<string, string> = {};
  let last = '';
  let isText = false;
  let edge = -1;
  for (const line of head.split(/\r?\n/)) {
    const [, key, all = ''] = line.match(/^([\w-]+):\s*(.*)$/) ?? [];
    if (key) {
      const [value] = splitComment(all);
      last = key;
      edge = -1;
      isText = BLOCK.test(value);
      fields[key] = isText ? '' : unquote(value);
      continue;
    }
    const [, space = '', dash, more = ''] =
      line.match(/^(\s*)(- )?\s*(.*?)\s*$/) ?? [];
    const value = isText ? more : unquote(splitComment(more)[0]);
    if (!last || !value) continue;
    if (dash && edge < 0) edge = space.length;
    const gap = dash && space.length <= edge ? ', ' : ' ';
    fields[last] = [fields[last], value].filter(Boolean).join(gap);
  }
  return fields;
};
