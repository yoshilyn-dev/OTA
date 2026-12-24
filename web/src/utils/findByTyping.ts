export const findByTyping = (
  names: string[],
  typed: string,
  from: number
): number => {
  const letters = typed.toLowerCase();
  const oneLetter = new Set(letters).size === 1;
  const wanted = oneLetter ? letters.charAt(0) : letters;
  const start = oneLetter ? from + 1 : from;
  const order = names.map((_, i) => (start + i) % names.length);
  const hit = order.find((i) => names[i]?.toLowerCase().startsWith(wanted));
  return hit ?? from;
};
