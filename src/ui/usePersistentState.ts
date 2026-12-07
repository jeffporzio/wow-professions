import { useEffect, useState } from 'react';

const PREFIX = 'wowprof:list:';

function load<T>(key: string, initial: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return initial;
    const v = JSON.parse(raw) as T;
    // Objects merge over the default so fields added later still get a value.
    if (initial && typeof initial === 'object' && !Array.isArray(initial) && v && typeof v === 'object') {
      return { ...initial, ...v };
    }
    return typeof v === typeof initial ? v : initial;
  } catch {
    return initial;
  }
}

/** useState that survives a page refresh, stored in localStorage under `key`. */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => load(key, initial));
  useEffect(() => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: keep working without persistence.
    }
  }, [key, value]);
  return [value, setValue] as const;
}
