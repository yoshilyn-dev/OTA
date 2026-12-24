import { useEffect, useRef } from 'react';

export const useHoldToTalk = (start: () => void, stop: () => void) => {
  const latest = useRef({ start, stop });
  latest.current = { start, stop };

  // Added once: a render while the keys are down must not forget them.
  useEffect(() => {
    let holding = false;
    const press = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || !event.ctrlKey) return;
      event.preventDefault();
      if (event.repeat || holding) return;
      holding = true;
      latest.current.start();
    };
    const letGo = () => {
      if (!holding) return;
      holding = false;
      latest.current.stop();
    };
    const release = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.key === 'Control') letGo();
    };
    addEventListener('keydown', press);
    addEventListener('keyup', release);
    addEventListener('blur', letGo);
    return () => {
      removeEventListener('keydown', press);
      removeEventListener('keyup', release);
      removeEventListener('blur', letGo);
    };
  }, []);
};
