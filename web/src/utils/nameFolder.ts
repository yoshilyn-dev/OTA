export const nameFolder = (path: string): string =>
  path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
