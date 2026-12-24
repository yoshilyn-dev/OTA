const LEFT_MIN = 420;
const RIGHT_MIN = 400;

export const clampShare = (share: number, width: number): number => {
  const least = (RIGHT_MIN / width) * 100;
  const most = 100 - (LEFT_MIN / width) * 100;
  return least > most ? 50 : Math.min(most, Math.max(least, share));
};
