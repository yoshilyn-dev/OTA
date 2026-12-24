export const countChanges = (patch: string) => {
  const counts = { added: 0, gone: 0 };
  let at = `\n${patch}`.indexOf('\n@@');
  if (at === -1) return counts;
  while (at < patch.length) {
    const first = patch[at];
    if (first === '+') counts.added += 1;
    else if (first === '-') counts.gone += 1;
    const end = patch.indexOf('\n', at);
    if (end === -1) break;
    at = end + 1;
  }
  return counts;
};
