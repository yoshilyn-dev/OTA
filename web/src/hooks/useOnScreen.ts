import { type RefObject, useEffect, useState } from 'react';

export const useOnScreen = (
  box: RefObject<HTMLElement>,
  element: RefObject<HTMLElement>
) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!element.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry?.isIntersecting ?? true),
      { root: box.current, rootMargin: '40px' }
    );
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [box, element]);

  return visible;
};
