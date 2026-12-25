export const listNumbers = (ids: number[]): string =>
  ids.join(', ').replace(/, (\d+)$/, ' and $1');
