import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useMediaQuery } from './useMediaQuery';
import { readStored, writeStored } from './useStored';
import type { Theme } from '@/lib/types';

interface ThemeState {
  theme: Theme;
  isDark: boolean;
  setTheme: (theme: Theme) => void;
}
const ThemeContext = createContext<ThemeState | null>(null);

const stored = (): Theme => {
  const value = readStored('theme');
  return value === 'LIGHT' || value === 'DARK' ? value : 'SYSTEM';
};

/** public/theme.js applies the same choice before the first paint. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState(stored);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const isDark = theme === 'DARK' || (theme === 'SYSTEM' && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const value = useMemo(
    () => ({
      theme,
      isDark,
      setTheme: (next: Theme) => {
        setThemeState(next);
        writeStored('theme', next);
      },
    }),
    [theme, isDark],
  );
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const state = useContext(ThemeContext);
  if (!state) throw new Error('useTheme needs a ThemeProvider above it');
  return state;
}
