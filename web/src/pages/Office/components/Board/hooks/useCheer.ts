import { useEffect, useRef, useState } from 'react';

const CHEER_FOR = 3000;

/** `done`: how many tickets are, once that is known. */
export const useCheer = (done: number | undefined) => {
  const before = useRef(done);
  const [cheering, setCheering] = useState(false);

  useEffect(() => {
    const was = before.current;
    if (was !== undefined && done !== undefined && done > was) {
      setCheering(true);
    }
    before.current = done;
  }, [done]);

  useEffect(() => {
    if (!cheering) return;
    const timer = setTimeout(() => setCheering(false), CHEER_FOR);
    return () => clearTimeout(timer);
  }, [cheering]);

  return cheering;
};
