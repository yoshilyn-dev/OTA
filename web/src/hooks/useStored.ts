import { useCallback, useState } from 'react';

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

export const useStored = <T>(key: string) => {
  const [value, setValue] = useState(() => read(key) as T | null);
  const store = useCallback(
    (next: T) => {
      setValue(next);
      localStorage.setItem(key, JSON.stringify(next));
    },
    [key]
  );
  return [value, store] as const;
};
