const NEVER = [
  ...['commit', 'push', 'pull', 'merge', 'rebase', 'reset', 'checkout'],
  ...['switch', 'cherry-pick', 'revert', 'am', 'clean'],
];
const LISTS: Record<string, RegExp> = {
  stash: /^(list|show)$/,
  worktree: /^list$/,
  branch:
    /^(-[alrv]+|--(show-current|list|all|remotes|contains|merged|no-merged|points-at|format.*|sort.*))$/,
  tag: /^(-[ln]\d*|--(list|contains|points-at|merged|sort.*))$/,
};
const EVERYTHING = /^(\.|\.[\\/]|\*|:[\\/].*)$/;
const WITH_VALUE = ['-C', '-c', '--git-dir', '--work-tree', '--namespace'];

export const checkGit = (words: string[]): string | undefined => {
  let at = 1;
  while (words[at]?.startsWith('-')) {
    at += WITH_VALUE.includes(words[at] ?? '') ? 2 : 1;
  }
  const name = words[at] ?? '';
  const rest = words.slice(at + 1);
  const files = rest.slice(rest.indexOf('--') + 1);
  const isOwn =
    files.length > 0 && !files.some((file) => EVERYTHING.test(file));
  if (name === 'checkout' && rest.includes('--') && isOwn) return;
  const has = (option: RegExp) => rest.some((word) => option.test(word));
  const isListOnly =
    has(/^(--staged|-\w*S\w*)$/) && !has(/^(--worktree|-\w*W\w*)$/);
  if (name === 'restore' && !isOwn && !isListOnly) return name;
  if (NEVER.includes(name)) return name;
  const list = LISTS[name];
  if (!list || rest.some((word) => list.test(word))) return;
  if (!rest.length && (name === 'branch' || name === 'tag')) return;
  return name;
};
