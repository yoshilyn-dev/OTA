export const describeRounds = (rounds: number): string => {
  if (!rounds) return '';
  const times = { 1: 'once', 2: 'twice' }[rounds] ?? `${rounds} times`;
  return `Sent back ${times}`;
};
