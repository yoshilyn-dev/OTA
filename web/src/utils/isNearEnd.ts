const NEAR = 1200;

export const isNearEnd = ({
  scrollHeight,
  clientHeight,
  scrollTop,
}: Pick<Element, 'scrollHeight' | 'clientHeight' | 'scrollTop'>): boolean =>
  scrollHeight - clientHeight - Math.abs(scrollTop) < NEAR;
