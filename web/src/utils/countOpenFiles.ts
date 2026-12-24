const MOST = 12_000;

export const countOpenFiles = (patches: string[]): number => {
  let length = 0;
  const tooMany = patches.findIndex((patch) => {
    length += patch.length;
    return length > MOST;
  });
  return tooMany === -1 ? patches.length : Math.max(1, tooMany);
};
