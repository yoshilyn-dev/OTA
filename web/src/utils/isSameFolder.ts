export const isSameFolder = (a: string, b: string | undefined): boolean =>
  a.toLowerCase() === b?.toLowerCase();
