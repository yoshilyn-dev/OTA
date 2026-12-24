export const cutText = (text: string, longest: number): string => {
  const missing = text.length - longest;
  if (missing <= 0) return text;
  return `${text.slice(0, longest)}\n… ${missing.toLocaleString('en-US')} more characters`;
};
