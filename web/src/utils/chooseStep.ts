/** The step between the lines of a chart, so that there are one to four. */
export const chooseStep = (most: number): number => {
  const size = 10 ** Math.floor(Math.log10(most));
  const share = [0.5, 1, 2, 5].find((each) => most / size / each <= 4) ?? 5;
  return share * size;
};
