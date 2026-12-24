export const splitList = (value = '') =>
  value
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((each) => each.trim().replace(/^(['"])(.*)\1$/, '$2'))
    .filter(Boolean);
