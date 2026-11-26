import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorTokens } from './tokens';

export type ThemeMode = 'light' | 'dark' | 'system';

type Theme = { colors: ColorTokens; isDark: boolean };

const ThemeContext = createContext<Theme>({ colors: lightColors, isDark: false });

/** Dark tokens are wired; the app ships light-only until Milestone 6 (mode defaults to 'light'). */
export function ThemeProvider({ mode = 'light', children }: { mode?: ThemeMode; children: ReactNode }) {
  const system = useColorScheme();
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const value = useMemo(() => ({ colors: isDark ? darkColors : lightColors, isDark }), [isDark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
