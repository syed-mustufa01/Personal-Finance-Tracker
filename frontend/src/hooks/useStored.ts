import { useState } from 'react';

export const readStored = (key: string) => {
  try {
    return localStorage.getItem(`mizan:${key}`);
  } catch {
    return null;
  }
};
export const writeStored = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(`mizan:${key}`);
    else localStorage.setItem(`mizan:${key}`, value);
  } catch {
    // Storage can be full or blocked. The choice then lasts until the page closes.
  }
};

/** A small choice that this browser remembers. Never used for financial data. */
export function useStoredFlag(key: string, initial = false) {
  const [value, setValue] = useState(() => (readStored(key) ?? String(initial)) === 'true');
  const update = (next: boolean) => {
    setValue(next);
    writeStored(key, String(next));
  };
  return [value, update] as const;
}
