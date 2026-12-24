import { useEffect, useRef, useState } from 'react';

import { Words } from '../Words/Words';

const SPEED = 90;
const LONGEST = 1.2;
const LETTERS = 4;

type Props = { text: string; onTyped: () => void };

export const Typed = ({ text, onTyped }: Props) => {
  const [count, setCount] = useState(0);
  const latest = useRef(onTyped);
  latest.current = onTyped;

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      latest.current();
      return setCount(text.length);
    }
    const speed = Math.max(SPEED, text.length / LONGEST);
    const start = performance.now();
    let frame = requestAnimationFrame(function type(now) {
      const next = Math.floor(((now - start) / 1000) * speed);
      setCount(Math.max(0, next - (next % LETTERS)));
      if (next < text.length) frame = requestAnimationFrame(type);
      else {
        setCount(text.length);
        latest.current();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [text]);

  return <Words text={text} count={count} />;
};
