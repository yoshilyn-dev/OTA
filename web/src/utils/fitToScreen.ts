/** Windows can enlarge the screen by 125%. Whole screen pixels keep it sharp. */
export const fitToScreen = (scale: number, ratio: number): number =>
  Math.round(scale * ratio) / ratio;
