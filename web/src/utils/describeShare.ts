export const describeShare = (part: number, all: number): string => {
  const share = (part / all) * 100;
  return share < 1 ? 'Under 1%' : `${Math.round(share)}%`;
};
