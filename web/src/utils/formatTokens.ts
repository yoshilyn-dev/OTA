const MILLION = 1_000_000;

export const formatTokens = (tokens: number): string => {
  if (tokens < 1000) return String(tokens);
  const thousands = Math.round(tokens / 1000);
  if (thousands < 1000) return `${thousands}k`;
  return `${Number((tokens / MILLION).toFixed(2))}M`;
};
